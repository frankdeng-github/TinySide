import { toast } from 'sonner';
import type { DictKey } from '../i18n';
import type { TabErrorCode } from '../i18n/tabError';

export function showPageActionError(
  res: { error?: string; errorCode?: TabErrorCode },
  t: (k: DictKey) => string,
  onRetry: () => void | Promise<void>,
) {
  if (res.errorCode === 'permission') {
    toast.error(res.error ?? t('err.needPagePermission'), {
      duration: 6000,
      action: {
        label: t('api.authorizeRetry'),
        onClick: () => {
          void chrome.permissions
            .request({ origins: ['https://*/*', 'http://*/*'] })
            .then((granted) => {
              if (granted) {
                void onRetry();
              } else {
                toast.error(t('settings.permissionDenied'));
              }
            })
            .catch(() => {
              toast.error(t('settings.permissionDenied'));
            });
        },
      },
    });
    return;
  }

  toast.error(res.error ?? t('settings.permissionDenied'));
}
