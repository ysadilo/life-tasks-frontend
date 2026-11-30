import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useSignOut } from './useSignOut';

/** `boardId → userId` of the member who takes over each shared board kept; every other owned board is deleted. */
export type HandOver = Record<string, string>;

/** Deletes the signed-in user's account, then signs out. */
export function useDeleteAccount() {
  const queryClient = useQueryClient();
  const signOut = useSignOut();
  return useMutation({
    mutationFn: (handOverTo: HandOver) => api.delete<void>('/me', { handOverTo }),
    onSuccess: () => {
      // Any request before the redirect would bootstrap a fresh, empty account.
      void queryClient.cancelQueries();
      queryClient.clear();
      void signOut();
    },
  });
}
