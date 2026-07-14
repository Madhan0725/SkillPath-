from django.apps import AppConfig


class UsersConfig(AppConfig):
    name = 'users'

    def ready(self):
        import threading
        import logging
        logger = logging.getLogger(__name__)

        def _bootstrap():
            try:
                from .views import create_default_admin
                create_default_admin()
            except BaseException as e:
                logger.warning(
                    "Could not create default admin (Firestore may be unreachable): %s", e
                )

        # Daemon thread — won't block server startup or prevent clean shutdown
        t = threading.Thread(target=_bootstrap, daemon=True, name="admin-bootstrap")
        t.start()
