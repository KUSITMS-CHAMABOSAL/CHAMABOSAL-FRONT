import { useMutation, useQueryClient } from "@tanstack/react-query";

import { certificationQueries } from "@/entities/certification";
import { roomQueries } from "@/entities/room";
import { sessionQueries } from "@/entities/session";

import { closeRoom } from "../api/potDecisionApi";

/**
 * 방을 닫아요. 방 나가기처럼 닫은 방의 캐시는 버리고, 내 방 목록에서 그 방을 먼저 빼서 기다리지 않고 이동해요.
 * 서버 값과 맞추려고 내 정보는 뒤에서 다시 받아요.
 */
export const useCloseRoom = (roomId: number) => {
  const queryClient = useQueryClient();
  const me = sessionQueries.me();
  return useMutation({
    mutationFn: () => closeRoom(roomId),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: roomQueries.today(roomId).queryKey });
      queryClient.removeQueries({ queryKey: certificationQueries.calendars(roomId) });
      queryClient.setQueryData(
        me.queryKey,
        data => data && { ...data, rooms: data.rooms.filter(room => room.roomId !== roomId) },
      );
      void queryClient.invalidateQueries({ queryKey: me.queryKey });
    },
  });
};
