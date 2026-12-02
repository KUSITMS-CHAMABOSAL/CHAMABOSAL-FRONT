import { useMutation, useQueryClient } from "@tanstack/react-query";

import { certificationQueries } from "@/entities/certification";
import { roomQueries } from "@/entities/room";
import { sessionQueries } from "@/entities/session";

import { deleteCertification } from "../api/certificationApi";

/**
 * 내 인증을 지워요. 공양미와 한 솥이 회수돼요.
 * 성공하면 오늘 탭에서 내 인증을 비우고 솥에서 회수된 석을 먼저 빼서 바로 알려요.
 * 서버 값과 맞추려고 오늘 탭, 캘린더, 내 정보는 성공하든 실패하든 뒤에서 다시 받아요.
 */
export const useDeleteCertification = (roomId: number) => {
  const queryClient = useQueryClient();
  const today = roomQueries.today(roomId);
  return useMutation({
    mutationFn: deleteCertification,
    onSuccess: ({ potRecalled }, certificationId) => {
      queryClient.setQueryData(today.queryKey, data => {
        const isMine = data?.members.some(
          member => member.isMe && member.certification?.certificationId === certificationId,
        );
        // 이미 지운 인증을 다시 지워도 성공이에요(회수 0). 그때는 바꿀 게 없어요.
        if (!data || !isMine) return data;
        return {
          ...data,
          // 목표를 채운 솥에 들어간 석은 회수하지 않아서 서버가 0으로 줘요(RICE-02).
          pot: { ...data.pot, amount: data.pot.amount - potRecalled },
          round: {
            ...data.round,
            certifiedCount: data.round.certifiedCount - 1,
            isAllCertified: false,
          },
          members: data.members.map(member =>
            member.isMe ? { ...member, certification: null } : member,
          ),
        };
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: today.queryKey });
      void queryClient.invalidateQueries({ queryKey: certificationQueries.calendars(roomId) });
      void queryClient.invalidateQueries({ queryKey: sessionQueries.me().queryKey });
    },
  });
};
