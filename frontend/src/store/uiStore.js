import { create } from 'zustand';

let toastId = 0;

const useUIStore = create((set, get) => ({
  toasts: [],
  profileModalOpen: false,
  openProfileModal: () => set({ profileModalOpen: true }),
  closeProfileModal: () => set({ profileModalOpen: false }),

  addToast: (toast) => {
    const id = ++toastId;
    set(state => ({
      toasts: [...state.toasts, { ...toast, id }]
    }));
    // Auto remove after 4 seconds
    setTimeout(() => {
      set(state => ({ toasts: state.toasts.filter(t => t.id !== id) }));
    }, 4000);
  },

  removeToast: (id) => set(state => ({
    toasts: state.toasts.filter(t => t.id !== id)
  })),

  // Convenience methods
  success: (title, message) => get().addToast({ type: 'success', title, message }),
  error: (title, message) => get().addToast({ type: 'error', title, message }),
  warning: (title, message) => get().addToast({ type: 'warning', title, message }),
  info: (title, message) => get().addToast({ type: 'info', title, message }),
}));

export default useUIStore;
