import i18n from "@ui/i18n";
import { useStudioStore } from "@ui/store/studio-store";

/**
 * Removes a wire from the active graph and confirms it with a toast.
 * @param wireId Id of the wire to remove
 */
export function disconnectWire(wireId: string): void {
  const state = useStudioStore.getState();
  state.removeWire(wireId);
  state.showToast(i18n.t("canvas.toastWireRemoved"));
}
