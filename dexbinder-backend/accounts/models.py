from django.conf import settings
from django.db import models


class UserProfile(models.Model):
    fk_user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="userprofile")

    first_name = models.CharField(max_length=150, blank=True)
    middle_name = models.CharField(max_length=150, blank=True)
    last_name = models.CharField(max_length=150, blank=True)
    suffix_name = models.CharField(max_length=10, blank=True)
    display_name = models.CharField(max_length=200, blank=True, db_index=True)
    avatar = models.ImageField(upload_to="avatars/", blank=True, null=True)
    phone = models.CharField(max_length=20, blank=True)
    email = models.EmailField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    # The profile is where these are edited; they are copied onto the login account on save.
    USER_FIELDS = ("first_name", "last_name", "email")

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        user = self.fk_user
        changed = [name for name in self.USER_FIELDS if getattr(user, name) != getattr(self, name)]
        if changed:
            for name in changed:
                setattr(user, name, getattr(self, name))
            user.save(update_fields=changed)

    def __str__(self):
        return self.display_name or self.fk_user.get_username()
