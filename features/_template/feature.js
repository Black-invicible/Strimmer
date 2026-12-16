/**
 * Feature module contract.
 * The app shell calls init(root, services) only after this feature's HTML is mounted.
 * Keep feature behaviour inside this module; use shared services passed by the shell.
 */
export function init(root, services = {}) {
  if (!root) throw new Error("Example feature requires a root element.");
  // Add feature-specific event listeners here.
  return () => {
    // Remove listeners and subscriptions here when the feature is unmounted.
  };
}
