import { useMutation, useQueryClient } from "@tanstack/react-query";

import { roomQueries } from "@/entities/room";
import { voteQueries } from "@/entities/vote";

import { kickMember } from "../api/kickMemberApi";

/**
 * 멤버를 내보내요. 성공하면 오늘 탭 멤버 목록에서 먼저 빼서 바로 닫아요.
 * 끝나면 성공하든 실패하든 오늘 탭을 뒤에서 다시 받아요.
 * 실패도 이미 나간 멤버(ROOM_009)나 바뀐 방장(ROOM_007)처럼 목록이 달라졌다는 뜻일 때가 많아요.
 * 남은 멤버가 모두 인증한 상태가 되면 서버가 바로 투표를 시작해서 투표 탭도 다시 받아요.
 * 인증 수와 투표 상태는 서버가 정해서 다시 받은 값으로 채워요.
 */
export const useKickMember = (roomId: number) => {
  const queryClient = useQueryClient();
  const today = roomQueries.today(roomId);
  return useMutation({
    mutationFn: (memberId: number) => kickMember(roomId, memberId),
    onSuccess: (_, memberId) => {
      queryClient.setQueryData(today.queryKey, data => {
        if (!data?.members.some(member => member.memberId === memberId)) return data;
        return {
          ...data,
          room: { ...data.room, memberCount: data.room.memberCount - 1 },
          members: data.members.filter(member => member.memberId !== memberId),
        };
      });
      void queryClient.invalidateQueries({ queryKey: voteQueries.all() });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: today.queryKey });
    },
  });
};
