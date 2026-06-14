from django.urls import path, re_path
from django.views.static import serve
from django.conf import settings

from store import views

urlpatterns = [
    # The shared key/value API the front-end (js/app.js) talks to.
    path("api/store", views.store),
    # Emails a share invite link to one person.
    path("api/invite", views.invite),
    # The app shell.
    path("", views.index),
    # Front-end assets, served straight from the project folder.
    re_path(r"^(?P<path>(?:css|js|assets)/.*)$", serve, {"document_root": settings.BASE_DIR}),
]
