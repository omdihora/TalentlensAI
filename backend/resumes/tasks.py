from celery import shared_task
from ai_engine.pipeline import run_resume_pipeline


@shared_task(bind=True, max_retries=2, default_retry_delay=5)
def process_resume_task(self, processing_job_id: str, target_job_id: str = None):
    run_resume_pipeline(processing_job_id, target_job_id=target_job_id)
