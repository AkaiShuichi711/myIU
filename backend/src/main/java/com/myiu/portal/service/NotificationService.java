package com.myiu.portal.service;

import com.myiu.portal.dto.NotificationDTO;
import com.myiu.portal.entity.*;
import com.myiu.portal.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;

    public List<NotificationDTO> getForUser(UUID userId) {
        return notificationRepository.findByUserIdOrderByCreatedAtDesc(userId)
                .stream().map(this::toDTO).toList();
    }

    public long getUnreadCount(UUID userId) {
        return notificationRepository.countByUserIdAndReadFalse(userId);
    }

    @Transactional
    public void markAllRead(UUID userId) {
        notificationRepository.markAllReadByUserId(userId);
    }

    private NotificationDTO toDTO(Notification n) {
        return NotificationDTO.builder()
                .id(n.getId()).userId(n.getUser().getId())
                .type(n.getType()).actorId(n.getActorId()).actorName(n.getActorName())
                .postId(n.getPostId()).commentId(n.getCommentId())
                .message(n.getMessage()).read(n.isRead())
                .linkTo(n.getLinkTo()).createdAt(n.getCreatedAt()).build();
    }
}
