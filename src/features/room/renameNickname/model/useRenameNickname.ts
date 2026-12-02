import { useMutation, useQueryClient } from "@tanstack/react-query";

import { roomQueries } from "@/entities/room";
import { sessionQueries } from "@/entities/session";
import { isApiError } from "@/shared/api";

import { updateMyNickname } from "../api/nicknameApi";

/**
 * 방 닉네임을 바꿔요. 닉네임은 내 정보의 방 목록과 오늘 탭에 있어요.
 * 성공하면 보낸 닉네임을 두 곳에 먼저 넣어 바로 닫고, 서버 값과 맞추려고 뒤에서 다시 받아요.
 * 투표 중이라 거절되면(ROOM_012) 오늘 탭을 다시 받아, 다음에 [닉네임 수정]을 누르면 바로 투표 중이라고 알려요.
 */
export const useRenameNickname = (roomId: number) => {
  const queryClient = useQueryClient();
  const me = sessionQueries.me();
  const today = roomQueries.today(roomId);
  return useMutation({
    mutationFn: (nickname: string) => updateMyNickname(roomId, nickname),
    onSuccess: (_, nickname) => {
      queryClient.setQueryData(
        me.queryKey,
        data =>
          data && {
            ...data,
            rooms: data.rooms.map(room => (room.roomId === roomId ? { ...room, nickname } : room)),
          },
      );
      queryClient.setQueryData(
        today.queryKey,
        data =>
          data && {
            ...data,
            members: data.members.map(member => (member.isMe ? { ...member, nickname } : member)),
          },
      );
      void queryClient.invalidateQueries({ queryKey: me.queryKey });
      void queryClient.invalidateQueries({ queryKey: today.queryKey });
    },
    onError: error => {
      if (isApiError(error, "ROOM_012"))
        void queryClient.invalidateQueries({ queryKey: today.queryKey });
    },
  });
};
