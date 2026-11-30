from common_app.services.jira import jira_issue_url
from planner.validators import validate_date_not_past
from rest_framework import serializers
from rest_framework.validators import UniqueTogetherValidator

from .models import DaysOff, Duty, DutyAssignment, PlannerSettings, Staff


class StaffSerializer(serializers.ModelSerializer):
    full_name = serializers.ReadOnlyField()

    class Meta:
        model = Staff
        fields = ("id", "email", "last_name", "first_name", "full_name")


class MonthlyDutyCountSerializer(serializers.Serializer):
    month = serializers.IntegerField()
    duty_count = serializers.IntegerField()


class StaffDutyStatsSerializer(serializers.Serializer):
    user = serializers.IntegerField()
    duties = MonthlyDutyCountSerializer(many=True)


class DaysOffSerializer(serializers.ModelSerializer):
    date = serializers.DateField(validators=[validate_date_not_past])

    class Meta:
        model = DaysOff
        fields = ("id", "date", "user")
        validators = [
            UniqueTogetherValidator(
                queryset=DaysOff.objects.all(),
                fields=["user", "date"],
                message="This person already has a day off on this date",
            )
        ]


class DaysOffBulkSerializer(serializers.Serializer):
    dates = serializers.ListField(
        child=serializers.DateField(validators=[validate_date_not_past]),
        allow_empty=False,
    )
    user = serializers.PrimaryKeyRelatedField(queryset=Staff.objects.all())

    def validate(self, data):
        user = data["user"]
        dates = data["dates"]

        if len(dates) != len(set(dates)):
            raise serializers.ValidationError("The request contains duplicate dates.")

        existing_dates = DaysOff.objects.filter(user=user, date__in=dates).values_list(
            "date", flat=True
        )

        if existing_dates:
            raise serializers.ValidationError(
                f"This person already has days off on: "
                f"{', '.join([date.isoformat() for date in existing_dates])}"
            )

        return data


class DutyAssignmentSerializer(serializers.ModelSerializer):

    class Meta:
        model = DutyAssignment
        fields = ("id", "duty", "user")


class DatesQuerySerializer(serializers.Serializer):
    start_date = serializers.DateField(required=True)
    end_date = serializers.DateField(required=True)


class DutyAssignmentGenerateSerializer(serializers.Serializer):
    dates = serializers.ListField(child=serializers.DateField(), allow_empty=False)
    people_per_day = serializers.IntegerField(max_value=10, min_value=1)


class DutyAssignmentChangeSerializer(serializers.Serializer):
    user_id_prev = serializers.IntegerField(allow_null=True)
    user_id_new = serializers.IntegerField(allow_null=True)
    date = serializers.DateField()


class DutyWithAssignmentsSerializer(serializers.ModelSerializer):
    users = serializers.SerializerMethodField()
    is_synced = serializers.SerializerMethodField()

    class Meta:
        model = Duty
        fields = ("id", "date", "users", "is_synced")

    def get_users(self, obj: Duty) -> list[dict]:
        # Staff fields plus this day's Jira issue for the person (null if none).
        return [
            {
                **StaffSerializer(a.user).data,
                "jira_issue_key": a.jira_issue_key or None,
                "jira_issue_url": jira_issue_url(a.jira_issue_key),
            }
            for a in obj.dutyassignment_set.all()
        ]

    def get_is_synced(self, obj: Duty) -> bool:
        """True when Jira already matches this day: every assignment has an
        issue and no changes since the last sync. A day with no assignments
        has nothing to sync."""
        return all(
            a.jira_issue_key and a.is_synced for a in obj.dutyassignment_set.all()
        )


class DutyIdsSerializer(serializers.ModelSerializer):
    duty_ids = serializers.ListField(child=serializers.IntegerField())

    class Meta:
        model = Duty
        fields = ("id", "duty_ids")


class PlannerSettingsSerializer(serializers.ModelSerializer):
    duty_weekdays = serializers.ListField(
        child=serializers.IntegerField(min_value=1, max_value=7),
        allow_empty=False,
        help_text="ISO weekdays: 1 = Monday ... 7 = Sunday",
    )

    class Meta:
        model = PlannerSettings
        fields = ("duty_weekdays",)

    def validate_duty_weekdays(self, value: list[int]) -> list[int]:
        return sorted(set(value))
