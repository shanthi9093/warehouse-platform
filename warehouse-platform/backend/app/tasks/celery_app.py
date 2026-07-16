from celery import Celery
from app.core.config import settings

celery_app = Celery("warehouse_tasks", broker=settings.CELERY_BROKER_URL, backend=settings.CELERY_RESULT_BACKEND)
celery_app.conf.update(task_serializer="json", accept_content=["json"], result_serializer="json", timezone="UTC", enable_utc=True,
    beat_schedule={
        "check-low-stock": {"task": "app.tasks.tasks.check_low_stock_alerts", "schedule": 3600.0},
        "daily-report": {"task": "app.tasks.tasks.daily_inventory_report", "schedule": 86400.0},
    })
