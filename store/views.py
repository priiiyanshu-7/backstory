"""
/api/store — the same little contract the Vercel function (api/store.js) speaks,
so js/app.js works unchanged. All data persists to ./data/db.sqlite3.

  GET  ?op=get&key=K            -> {"value": <string|null>}
  GET  ?op=list&prefix=P        -> {"keys": [...]}
  POST {op:"set", key, value}   -> {"ok": true}
  POST {op:"delete", key}       -> {"ok": true}
"""
import json

from django.conf import settings
from django.core.mail import send_mail
from django.http import FileResponse, JsonResponse
from django.views.decorators.csrf import csrf_exempt

from .models import KV


@csrf_exempt
def store(request):
    if request.method == "GET":
        op = request.GET.get("op")
        if op == "get":
            row = KV.objects.filter(key=request.GET.get("key", "")).values_list("value", flat=True).first()
            return JsonResponse({"value": row})  # None when missing → JSON null
        if op == "list":
            prefix = request.GET.get("prefix", "")
            keys = list(KV.objects.filter(key__startswith=prefix).values_list("key", flat=True))
            return JsonResponse({"keys": keys})
        return JsonResponse({"error": "bad-op"}, status=400)

    if request.method == "POST":
        try:
            body = json.loads(request.body or b"{}")
        except ValueError:
            body = {}
        op = body.get("op")
        if op == "set":
            key = body.get("key")
            if not key:
                return JsonResponse({"error": "no-key"}, status=400)
            KV.objects.update_or_create(key=key, defaults={"value": str(body.get("value") or "")})
            return JsonResponse({"ok": True})
        if op == "delete":
            key = body.get("key")
            if not key:
                return JsonResponse({"error": "no-key"}, status=400)
            KV.objects.filter(key=key).delete()
            return JsonResponse({"ok": True})
        return JsonResponse({"error": "bad-op"}, status=400)

    return JsonResponse({"error": "method-not-allowed"}, status=405)


@csrf_exempt
def invite(request):
    """Email a project invite link to one person.

    POST {email, role, link, project, inviter} -> {"sent": bool, "backend": "smtp"|"console", "error": str|null}

    With no mail credentials configured the email is printed to the server console
    (backend "console") — so the front-end can tell the user to copy the link instead.
    """
    if request.method != "POST":
        return JsonResponse({"error": "method-not-allowed"}, status=405)
    try:
        body = json.loads(request.body or b"{}")
    except ValueError:
        body = {}
    email = (body.get("email") or "").strip()
    link = (body.get("link") or "").strip()
    if not email or not link:
        return JsonResponse({"error": "email-and-link-required"}, status=400)

    role = "editor" if body.get("role") == "editor" else "viewer"
    project = (body.get("project") or "a Backstory project").strip()
    inviter = (body.get("inviter") or "").strip()
    verb = "edit" if role == "editor" else "view and comment on"

    subject = f'You\'ve been invited to "{project}" on Backstory'
    who = f"{inviter} has" if inviter else "You've been"
    message = (
        f'{who} invited you to {verb} the flow doc "{project}" on Backstory.\n\n'
        f"Open it here:\n{link}\n\n"
        f"You'll have {role} access. The link signs you in as {email} on the device you open it with.\n"
    )

    backend = "smtp" if settings.EMAIL_BACKEND.endswith("smtp.EmailBackend") else "console"
    try:
        send_mail(subject, message, settings.DEFAULT_FROM_EMAIL, [email], fail_silently=False)
        return JsonResponse({"sent": True, "backend": backend, "error": None})
    except Exception as e:
        return JsonResponse({"sent": False, "backend": backend, "error": str(e)}, status=502)


def index(request):
    """Serve the app shell at /."""
    return FileResponse(open(settings.BASE_DIR / "index.html", "rb"))
