from celery import shared_task
from inbox.gmail_service import sync_gmail_account
from inbox.models import ConnectedEmailAccount, SpreadsheetConnection
from inbox.sheets_service import sync_google_sheet


@shared_task
def sync_all_connected_mailboxes():
    for acc in ConnectedEmailAccount.objects.filter(is_active=True, provider="gmail"):
        sync_gmail_account(acc)
    for sheet in SpreadsheetConnection.objects.filter(auto_sync=True, provider="google_sheets"):
        sync_google_sheet(sheet)
