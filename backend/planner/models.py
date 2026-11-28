from bulk_update_or_create import BulkUpdateOrCreateQuerySet
from django.db import models
from django.db.models import Q


class Staff(models.Model):
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    email = models.EmailField(unique=True)
    priority = models.IntegerField(default=0)
    jira_team_id = models.CharField(max_length=100, default="", blank=True)
    jira_account_id = models.CharField(max_length=100, default="", blank=True)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=Q(priority__gte=0), name="priority_gte_0")
        ]

    @property
    def full_name(self):
        return f"{self.first_name} {self.last_name}".strip()

    def __str__(self):
        return self.full_name


class DaysOff(models.Model):
    user = models.ForeignKey(Staff, on_delete=models.CASCADE)
    date = models.DateField(db_index=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "date"], name="unique_day_off")
        ]

    def __str__(self):
        return f"{self.date} - userid: {self.user.id}"


class Duty(models.Model):
    date = models.DateField(db_index=True, unique=True)

    objects = BulkUpdateOrCreateQuerySet.as_manager()

    def __str__(self):
        return str(self.date)


class DutyAssignment(models.Model):
    user = models.ForeignKey(Staff, on_delete=models.CASCADE)
    duty = models.ForeignKey(Duty, on_delete=models.CASCADE)
    jira_issue_key = models.CharField(max_length=200, default="", blank=True)
    is_synced = models.BooleanField(default=False)

    objects = BulkUpdateOrCreateQuerySet.as_manager()

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "duty"], name="unique_user_duty")
        ]


def default_duty_weekdays() -> list[int]:
    return [3, 5]  # ISO weekdays: Wednesday, Friday


class PlannerSettings(models.Model):
    """Team-wide planner settings. A single row (pk=1), see ``load``."""

    # ISO weekdays (1 = Monday ... 7 = Sunday) offered as the default duty days
    # by the schedule date picker.
    duty_weekdays = models.JSONField(default=default_duty_weekdays)

    class Meta:
        verbose_name_plural = "planner settings"

    @classmethod
    def load(cls) -> "PlannerSettings":
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def __str__(self):
        return f"Planner settings (duty weekdays: {self.duty_weekdays})"
