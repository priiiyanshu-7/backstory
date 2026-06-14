from django.db import models


class KV(models.Model):
    """One shared key/value pair. The front-end stores its projects, screens and
    comments as JSON strings under keys like 'gd:index', 'gd:proj:<id>', etc."""

    key = models.CharField(max_length=512, unique=True, db_index=True)
    value = models.TextField(blank=True, default="")
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.key
