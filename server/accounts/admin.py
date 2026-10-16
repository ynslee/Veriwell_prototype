"""Django Admin configuration for local account management."""

from django import forms
from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from django.contrib.auth.forms import UserCreationForm
from django.contrib.auth.models import User
from django.forms.models import BaseInlineFormSet
from django.http import HttpRequest

from accounts.models import AccountProfile


class AdminUserCreationForm(UserCreationForm):
    email = forms.EmailField(max_length=150)
    username = forms.CharField(required=False, widget=forms.HiddenInput)

    class Meta:
        model = User
        fields = ("username", "email")

    def clean(self) -> dict[str, object]:
        cleaned_data = super().clean() or {}
        email = cleaned_data.get("email")
        if isinstance(email, str):
            normalized_email = email.strip().casefold()
            self.cleaned_data["email"] = normalized_email
            self.cleaned_data["username"] = normalized_email
        return self.cleaned_data


class AccountProfileInlineFormSet(BaseInlineFormSet):
    def save_new(self, form: forms.ModelForm, commit: bool = True) -> AccountProfile:
        profile = super().save_new(form, commit=False)
        profile.email = self.instance.email
        if commit:
            profile.save()
        return profile


class AccountProfileInline(admin.StackedInline):
    model = AccountProfile
    formset = AccountProfileInlineFormSet
    extra = 1
    max_num = 1
    min_num = 1
    validate_min = True
    can_delete = False
    fields = ("display_name", "preferred_glucose_unit", "timezone")


admin.site.unregister(User)


@admin.register(User)
class VeriWellUserAdmin(UserAdmin):
    add_form = AdminUserCreationForm
    fieldsets = (
        (None, {"fields": ("username", "password")}),
        ("Personal info", {"fields": ("email",)}),
        ("Account status", {"fields": ("is_active",)}),
        ("Important dates", {"fields": ("last_login",)}),
    )
    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": ("username", "email", "password1", "password2"),
            },
        ),
    )
    inlines = (AccountProfileInline,)
    list_display = ("username", "email", "is_active", "is_staff")
    search_fields = ("username", "email")

    def get_readonly_fields(self, request: HttpRequest, obj: User | None = None) -> tuple[str, ...]:
        if obj is None:
            return ()
        return ("username", "email", "last_login")

    def has_delete_permission(self, request: HttpRequest, obj: User | None = None) -> bool:
        return False


@admin.register(AccountProfile)
class AccountProfileAdmin(admin.ModelAdmin):
    list_display = ("email", "display_name", "preferred_glucose_unit", "timezone")
    search_fields = ("email", "display_name")
    list_filter = ("preferred_glucose_unit",)
    readonly_fields = ("user", "email", "created_at", "updated_at")
    fields = (
        "user",
        "email",
        "display_name",
        "preferred_glucose_unit",
        "timezone",
        "created_at",
        "updated_at",
    )

    def has_add_permission(self, request: HttpRequest) -> bool:
        return False

    def has_delete_permission(
        self, request: HttpRequest, obj: AccountProfile | None = None
    ) -> bool:
        return False
