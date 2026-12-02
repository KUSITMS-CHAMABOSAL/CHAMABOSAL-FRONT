import { useMutation, useQueryClient } from "@tanstack/react-query";

import { certificationQueries } from "@/entities/certification";
import { roomQueries } from "@/entities/room";
import { sessionQueries } from "@/entities/session";

import { leaveRoom } from "../api/leaveRoomApi";

/**
 * 방에서 나가요. 나간 방의 오늘 탭과 캘린더 캐시는 버려요.
 * 내 방 목록에서 그 방을 먼저 빼서, 진입 분기가 기다리지 않고 남은 방이나 첫 화면으로 보내요.
 * 서버 값과 맞추려고 내 정보는 뒤에서 다시 받아요.
 */
export const useLeaveRoom = (roomId: number) => {
  const queryClient = useQueryClient();
  const me = sessionQueries.me();
  return useMutation({
    mutationFn: () => leaveRoom(roomId),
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
