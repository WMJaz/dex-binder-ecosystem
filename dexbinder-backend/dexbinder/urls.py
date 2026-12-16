from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from rest_framework_simplejwt.views import TokenRefreshView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/refresh/", TokenRefreshView.as_view(), name="token_refresh"),

    # APP URLs
    path("api/app/auth_manager/", include("auth_manager.urls")),
    path("api/app/accounts/", include("accounts.urls")),
    path("api/app/references/", include("references.urls")),
    path("api/app/cards/", include("cards.urls")),
]

# Serves uploaded files in local development only (does nothing when DEBUG is off).
urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
