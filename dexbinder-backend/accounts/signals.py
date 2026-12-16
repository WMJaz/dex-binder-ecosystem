from django.conf import settings
from django.db.models.signals import post_save
from django.dispatch import receiver

from .models import UserProfile


@receiver(post_save, sender=settings.AUTH_USER_MODEL)
def create_user_profile(sender, instance, created, raw=False, **kwargs):
    """Every new account gets a profile."""
    if not created or raw:
        return
    UserProfile.objects.create(
        fk_user=instance,
        first_name=instance.first_name,
        last_name=instance.last_name,
        email=instance.email,
        display_name=instance.get_username(),
    )
