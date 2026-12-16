from django.contrib import admin

from .models import UserProfile


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ("fk_user", "display_name", "email", "phone")
    search_fields = ("fk_user__username", "display_name", "first_name", "last_name", "email")
