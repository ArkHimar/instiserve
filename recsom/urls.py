
from django.contrib import admin
from django.urls import path, include
from django.contrib.auth import views as auth_views
from . import settings

# The admin appends a catch-all pattern, r"(?P<url>.*)$", that matches any path
# under /admin/ - including /admin/login with the trailing slash missing. That
# matters here because Vercel strips trailing slashes from requests it proxies,
# so /admin/login/ can arrive as /admin/login. With the catch-all in place the
# slashless path resolves, Django's APPEND_SLASH then redirects back to the
# slash form, the proxy strips it again, and the browser loops forever while
# growing a nested ?next= parameter. Turning the catch-all off lets the entry
# point in api/index.py see that the slash was stripped and restore it.
# Known app indexes are registered separately, so /admin/<app>/ still works.
admin.site.final_catch_all_view = False

urlpatterns = [
    path('admin/', admin.site.urls),
    path('', include('users.urls')),
    path('student/', include('students.urls')),
    path('api-auth/', include('rest_framework.urls')),
    path('password-reset/', auth_views.PasswordResetView.as_view(template_name='user/password_reset.html'),name='password_reset'),
    path('password-reset-done/', auth_views.PasswordResetDoneView.as_view(template_name='user/password_reset_done.html'),name='password_reset_done'),
    path('password-reset-confirm/<uidb64>/<token>/', auth_views.PasswordResetConfirmView.as_view(template_name='user/password_reset_confirm.html'),name='password_reset_confirm'),
    path('password-reset-complete/', auth_views.PasswordResetCompleteView.as_view(template_name='user/password_reset_complete.html'),name='password_reset_complete'),
]

