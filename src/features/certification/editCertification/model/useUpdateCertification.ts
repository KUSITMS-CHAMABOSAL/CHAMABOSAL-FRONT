import { useMutation, useQueryClient } from "@tanstack/react-query";

import { certificationQueries } from "@/entities/certification";
import { roomQueries } from "@/entities/room";

import { updateCertification } from "../api/certificationApi";
import type { CertificationUpdateRequest } from "./types";

/**
 * 내 인증을 고쳐요. 공양미는 바뀌지 않아요.
 * 성공하면 응답의 인증을 오늘 탭에 먼저 넣어 바로 돌아가요.
 * 결과가 바뀌면 솥 양이 달라질 수 있어 오늘 탭과 캘린더는 뒤에서 다시 받아요.
 */
export const useUpdateCertification = (roomId: number) => {
  const queryClient = useQueryClient();
  const today = roomQueries.today(roomId);
  return useMutation({
    mutationFn: ({
      certificationId,
      body,
    }: {
      certificationId: number;
      body: CertificationUpdateRequest;
    }) => updateCertification(certificationId, body),
    onSuccess: updated => {
      queryClient.setQueryData(
        today.queryKey,
        data =>
          data && {
            ...data,
            members: data.members.map(member =>
              member.isMe && member.certification?.certificationId === updated.certificationId
                ? { ...member, certification: { ...member.certification, ...updated } }
                : member,
            ),
          },
      );
      void queryClient.invalidateQueries({ queryKey: today.queryKey });
      void queryClient.invalidateQueries({ queryKey: certificationQueries.calendars(roomId) });
    },
  });
};
