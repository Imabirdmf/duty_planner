import datetime
import itertools
import logging
from typing import TypedDict

import requests
from common_app.services.jira import IssueData, JiraService
from django.db import transaction
from django.db.models import QuerySet
from planner.models import DaysOff, Duty, DutyAssignment, Staff
from planner.services.planner import Planner
from planner.services.repositories.days_off_repository import DaysOffRepository
from planner.services.repositories.duty_assignment_repository import (
    DutyAssignmentRepository,
)
from planner.services.repositories.duty_repository import DutyRepository
from planner.services.repositories.staff_repository import StaffRepository

logger = logging.getLogger(__name__)


class AssignmentConflictError(Exception):
    """The requested change would put a person on a day they already have."""


class JiraSyncFailure(TypedDict):
    date: str
    user: str
    message: str


class JiraSyncResult(TypedDict):
    created: int
    updated: int
    skipped: int
    failed: list[JiraSyncFailure]


def _sync_failure(assignment: DutyAssignment, message: str) -> JiraSyncFailure:
    return {
        "date": assignment.duty.date.isoformat(),
        "user": assignment.user.full_name,
        "message": message,
    }


class ManageAssignments:
    def __init__(self):
        self.duty_repo = DutyRepository()
        self.duty_assignment_repo = DutyAssignmentRepository()
        self.staff_repo = StaffRepository()
        self.days_off_repo = DaysOffRepository()

    def create_plan(self, start_date, end_date, people_per_day) -> dict:
        plan = Planner(
            start_date,
            end_date,
            people_per_day,
            duty_repo=self.duty_repo,
            staff_repo=self.staff_repo,
            days_off_repo=self.days_off_repo,
            duty_assignment_repo=self.duty_assignment_repo,
        )
        errors = plan.create_plan()
        plan.set_minimum_priority()
        return errors

    def _resolve_date_range(
        self, start_date: datetime.date, end_date: datetime.date | None
    ) -> tuple[datetime.date, datetime.date]:
        return start_date, end_date if end_date is not None else start_date

    def get_duties_by_date(
        self, start_date: datetime.date, end_date: datetime.date | None = None
    ) -> QuerySet[Duty]:
        start_date, end_date = self._resolve_date_range(start_date, end_date)
        return self.duty_repo.get_list_of_duties(start_date, end_date)

    def create_duty_days(self, dates: list[datetime.date]) -> list[datetime.date]:
        sorted_dates = sorted(dates)
        return self.duty_repo.save_duty_days(sorted_dates)

    def get_duty_assignments(
        self, start_date: datetime.date, end_date: datetime.date | None = None
    ) -> QuerySet[DutyAssignment]:
        start_date, end_date = self._resolve_date_range(start_date, end_date)
        return self.duty_assignment_repo.get_list_of_duty_assignment(
            start_date, end_date
        )

    def get_date_range(
        self, dates: list[datetime.date]
    ) -> tuple[datetime.date, datetime.date]:
        return dates[0], dates[-1]

    def get_days_off(
        self,
        start_date: datetime.date | None = None,
        end_date: datetime.date | None = None,
    ) -> QuerySet[DaysOff]:
        if start_date and end_date:
            return self.days_off_repo.get_list_of_days_off(start_date, end_date)
        else:
            return self.days_off_repo.get_all()

    def create_days_off(
        self, user_id: int, dates: list[datetime.date]
    ) -> list[DaysOff]:
        return self.days_off_repo.bulk_create(user_id, dates)

    def get_all_staff(self) -> QuerySet[Staff]:
        return self.staff_repo.get_all()

    def get_active_staff(self) -> QuerySet[Staff]:
        return self.staff_repo.get_active()

    def get_all_duty_assignments(self) -> QuerySet[DutyAssignment]:
        return self.duty_assignment_repo.get_all()

    def get_all_duties(self) -> QuerySet[Duty]:
        return self.duty_repo.get_all()

    def create_assignment(
        self, duty_date: datetime.date, user_id: int
    ) -> DutyAssignment:
        with transaction.atomic():
            duty = self.duty_repo.get_or_create_by_date(duty_date)
            duty_assignment = self.duty_assignment_repo.create(
                duty=duty, user_id=user_id
            )
            self.staff_repo.update_priority(user_id, diff=1)
        return duty_assignment

    def update_assignment(
        self, duty_date: datetime.date, prev_user_id: int, new_user_id: int
    ) -> DutyAssignment:
        with transaction.atomic():
            duty = self.duty_repo.get_first_element_by_date(duty_date)
            duty_assignment = self.duty_assignment_repo.get_assignment_by_duty_and_user(
                duty.id, prev_user_id
            )
            self.duty_assignment_repo.update(
                duty_assignment.id, user_id=new_user_id, is_synced=False
            )
            self.staff_repo.update_priority(new_user_id, diff=1)
            self.staff_repo.update_priority(prev_user_id, diff=-1)
        return duty_assignment

    def delete_assignment(self, duty_date: datetime.date, user_id: int) -> None:
        with transaction.atomic():
            duty_assignment = self.duty_assignment_repo.get_first_element_by_user(
                duty_date, user_id
            )
            self.duty_assignment_repo.delete(duty_assignment.id)
            self.staff_repo.update_priority(user_id, diff=-1)

    def make_assignment(
        self, duty_date, prev_user_id: int | None, new_user_id: int | None
    ) -> None:
        if new_user_id and new_user_id != prev_user_id:
            self._ensure_not_on_duty(duty_date, new_user_id)
        if prev_user_id and new_user_id:
            self.update_assignment(duty_date, prev_user_id, new_user_id)
        elif prev_user_id is None and new_user_id:
            self.create_assignment(duty_date, user_id=new_user_id)
        elif prev_user_id and new_user_id is None:
            self.delete_assignment(duty_date, user_id=prev_user_id)

    def _ensure_not_on_duty(self, duty_date: datetime.date, user_id: int) -> None:
        duty = self.duty_repo.get_first_element_by_date(duty_date)
        if duty and self.duty_assignment_repo.user_has_assignment_for_duty_id(
            user_id, duty.id
        ):
            name = self.staff_repo.get_by_id(user_id).full_name
            raise AssignmentConflictError(
                f"{name} is already on duty on {duty_date.isoformat()}"
            )

    def get_staff_duties(self, start_date: datetime.date, end_date: datetime.date):
        stats = self.duty_assignment_repo.get_duty_stats(
            start_date=start_date, end_date=end_date
        )
        grouped_stats = itertools.groupby(stats, key=lambda x: x["user_id"])
        result = []
        for key, values in grouped_stats:
            duties = [
                {"month": x["month"].month, "duty_count": x["duty_count"]}
                for x in values
            ]
            result.append({"user": key, "duties": duties})
        return result

    def bulk_delete_duties_by_id(self, ids: list[int]) -> int:
        with transaction.atomic():
            # Give each person back the duties that are being removed, so the
            # next generation doesn't treat them as already served.
            removed = self.duty_assignment_repo.count_by_user_for_duty_ids(ids)
            for user_id, count in removed.items():
                self.staff_repo.update_priority(user_id, diff=-count)
            return self.duty_repo.bulk_delete_by_id(ids)

    def create_or_update_jira_ticket(
        self, duty_ids: list[int], jira: JiraService
    ) -> JiraSyncResult:
        assignments = list(
            self.duty_assignment_repo.get_list_by_duty_ids(duty_ids).order_by(
                "duty__date", "user__last_name"
            )
        )
        to_create = [a for a in assignments if not a.jira_issue_key]
        to_update = [a for a in assignments if a.jira_issue_key and not a.is_synced]
        result: JiraSyncResult = {
            "created": 0,
            "updated": 0,
            "skipped": len(assignments) - len(to_create) - len(to_update),
            "failed": [],
        }

        if to_create:
            created = jira.bulk_create_issues(
                [
                    IssueData(a.duty.date, a.user.jira_team_id, a.user.jira_account_id)
                    for a in to_create
                ]
            )
            for idx, assignment in enumerate(to_create):
                if idx in created.keys:
                    # Persist right away so a retry never creates a duplicate issue.
                    self.duty_assignment_repo.update(
                        assignment.id,
                        jira_issue_key=created.keys[idx],
                        is_synced=True,
                    )
                    result["created"] += 1
                else:
                    message = created.errors.get(idx, "Issue was not created")
                    result["failed"].append(_sync_failure(assignment, message))

        for assignment in to_update:
            try:
                jira.update_issue(
                    assignment.jira_issue_key,
                    assignment.user.jira_team_id,
                    assignment.user.jira_account_id,
                )
            except requests.RequestException as e:
                logger.warning("Jira update failed for %s: %s", assignment.id, e)
                result["failed"].append(_sync_failure(assignment, str(e)))
                continue
            self.duty_assignment_repo.update(assignment.id, is_synced=True)
            result["updated"] += 1

        return result
