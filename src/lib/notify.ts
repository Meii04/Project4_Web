/** Âm báo và thông báo trình duyệt cho đơn mới (Web Audio API — không cần tệp âm thanh). */

let audioCtx: AudioContext | null = null;

/** Phát tiếng "ding-dong". Trình duyệt chỉ cho phát âm sau khi người dùng đã tương tác với trang. */
export function playNewOrderSound() {
  try {
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    audioCtx = audioCtx ?? new Ctor();
    const ctx = audioCtx;
    if (ctx.state === 'suspended') void ctx.resume();

    const start = ctx.currentTime;
    [
      { freq: 880, at: 0 },
      { freq: 1175, at: 0.2 },
    ].forEach(({ freq, at }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start + at);
      gain.gain.exponentialRampToValueAtTime(0.3, start + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + at + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start + at);
      osc.stop(start + at + 0.45);
    });
  } catch {
    /* bị chặn hoặc không hỗ trợ — bỏ qua */
  }
}

export type NotificationState = NotificationPermission | 'unsupported';

export const getNotificationState = (): NotificationState =>
  typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported';

/** Phải gọi từ thao tác của người dùng (bấm nút). Trình duyệt chỉ cho phép trên HTTPS hoặc localhost. */
export async function requestNotificationPermission(): Promise<NotificationState> {
  if (getNotificationState() === 'unsupported') return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function showBrowserNotification(title: string, body: string, onClick?: () => void): boolean {
  if (getNotificationState() !== 'granted') return false;
  try {
    const n = new Notification(title, { body, tag: 'new-pending-order' }); // cùng tag → thay thế, không dồn thông báo
    n.onclick = () => {
      window.focus();
      onClick?.();
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}
