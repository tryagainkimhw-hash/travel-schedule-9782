type Listener = (message: string) => void;
const listeners = new Set<Listener>();

/** 화면 아래에 잠깐 뜨는 알림 */
export function toast(message: string) {
  listeners.forEach((l) => l(message));
}

export function onToast(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
