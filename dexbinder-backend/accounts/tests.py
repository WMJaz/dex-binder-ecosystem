from django.contrib.auth.models import User
from django.test import TestCase


class UserProfileTests(TestCase):
    def test_new_account_gets_a_profile(self):
        user = User.objects.create_user("ash", email="ash@example.com", first_name="Ash")
        profile = user.userprofile
        self.assertEqual(profile.display_name, "ash")
        self.assertEqual(profile.first_name, "Ash")
        self.assertEqual(profile.email, "ash@example.com")

    def test_profile_names_are_copied_to_the_account(self):
        user = User.objects.create_user("misty")
        profile = user.userprofile
        profile.first_name = "Misty"
        profile.last_name = "Waterflower"
        profile.save()
        user.refresh_from_db()
        self.assertEqual((user.first_name, user.last_name), ("Misty", "Waterflower"))
