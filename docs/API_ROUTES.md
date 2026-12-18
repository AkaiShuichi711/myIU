# myIU Portal - API Routes Reference

Base URL: `http://localhost:8080`

Unless stated otherwise, routes require a valid portal JWT in `Authorization: Bearer <token>`.
Spring response bodies that contain a single resource or list normally use:

```json
{ "success": true, "message": null, "data": {} }
```

## Authentication

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/oauth2/authorization/microsoft` | Public | Start Microsoft OAuth2/OIDC login |
| GET | `/login/oauth2/code/microsoft` | Public | Microsoft callback |
| POST | `/api/auth/login` | Public | Intentionally returns `405`; password login is disabled |
| POST | `/api/auth/register` | Public | Intentionally returns `405`; self-registration is disabled |
| GET | `/api/auth/me` | JWT | Current user |
| POST | `/api/auth/logout` | JWT | Revoke the current JWT identifier |

## Users

| Method | Path | Description |
|---|---|---|
| GET | `/api/users` | List users |
| GET | `/api/users/{id}` | Get a user |
| GET | `/api/users/by-username/{username}` | Get a user by username |
| GET | `/api/users/search?q={term}` | Search users |
| PUT | `/api/users/{id}` | Update a user |
| POST | `/api/users/{id}/avatar` | Upload profile avatar |

## Courses and groups

| Method | Path | Description |
|---|---|---|
| GET | `/api/courses` | List courses |
| GET | `/api/courses/{id}` | Get a course |
| POST | `/api/courses` | Create a course (`lecturer`) |
| PUT | `/api/courses/{id}` | Update a course (`lecturer`) |
| DELETE | `/api/courses/{id}` | Delete a course (`lecturer`) |
| GET | `/api/course-groups?courseId=&lecturerId=` | Query course groups |
| POST | `/api/course-groups` | Create a course group (`lecturer`) |
| DELETE | `/api/course-groups/{id}` | Delete a course group (`lecturer`) |
| GET | `/api/course-groups/lecturer/{lecturerId}/courses` | Courses assigned to a lecturer through groups |
| GET | `/api/group-members` | Query group members by optional `groupId`, `courseId`, or `studentId` |
| POST | `/api/group-members` | Add a group member |
| DELETE | `/api/group-members/{id}` | Remove a group member |
| GET | `/api/group-members/student/{studentId}/courses` | Courses containing a student |

## Course posts and assignments

| Method | Path | Description |
|---|---|---|
| GET | `/api/course-posts?courseId=` | List course posts |
| POST | `/api/course-posts` | Create a course post (`lecturer`) |
| DELETE | `/api/course-posts/{id}` | Delete a course post (`lecturer`) |
| POST | `/api/submissions` | Submit or resubmit an assignment |
| GET | `/api/submissions?coursePostId=` | All submissions for an assignment (`lecturer`) |
| GET | `/api/submissions/mine?coursePostId=` | Current student's submission |
| PUT | `/api/submissions/{id}/grade` | Grade a submission (`lecturer`) |

Submission statuses: `SUBMITTED`, `LATE`, `GRADED`.

## Timetable

| Method | Path | Description |
|---|---|---|
| GET | `/api/timetable` | Current user's timetable |
| GET | `/api/courses/{courseId}/schedules` | Schedules for a course |
| POST | `/api/courses/{courseId}/schedules` | Add a schedule (`lecturer`) |
| DELETE | `/api/course-schedules/{scheduleId}` | Delete a schedule |

## Attendance

| Method | Path | Description |
|---|---|---|
| GET | `/api/attendance?courseId=&date=&studentId=` | Query attendance |
| GET | `/api/attendance/mine?courseId=` | Current student's attendance |
| POST | `/api/attendance` | Upsert one attendance record |
| POST | `/api/attendance/bulk` | Upsert multiple records |
| DELETE | `/api/attendance/{id}` | Delete a record |

## Grades

| Method | Path | Description |
|---|---|---|
| GET | `/api/grades?courseId=&studentId=` | Query grades |
| POST | `/api/grades` | Create or update a grade (`lecturer`) |

## Social posts

| Method | Path | Description |
|---|---|---|
| POST | `/api/posts` | Create a post |
| GET | `/api/posts` | Feed posts |
| GET | `/api/posts/{id}` | Post detail |
| GET | `/api/posts/user/{userId}` | Posts by a user |
| PUT | `/api/posts/{id}` | Update a post |
| DELETE | `/api/posts/{id}` | Delete a post |
| POST | `/api/posts/{id}/like` | Toggle like |
| POST | `/api/posts/{id}/save` | Toggle save |
| DELETE | `/api/posts/{id}/save` | Remove save |
| GET | `/api/posts/saved` | Saved posts |
| POST | `/api/posts/upload-image` | Upload post media |
| POST | `/api/comments/post/{postId}` | Create a comment |
| GET | `/api/comments/post/{postId}` | Comments for a post |
| DELETE | `/api/comments/{id}` | Delete a comment |
There is no portal endpoint for creating notifications from like/comment/mention actions.
Notification records are created and pushed by backend services where implemented.

## Notifications

| Method | Path | Description |
|---|---|---|
| GET | `/api/notifications` | Notifications for the current user |
| GET | `/api/notifications/unread-count` | Unread notification count |
| POST | `/api/notifications/mark-all-read` | Mark all notifications read |

## Forms

| Method | Path | Description |
|---|---|---|
| GET | `/api/forms/templates` | List form templates |
| POST | `/api/forms/templates` | Create a template |
| PUT | `/api/forms/templates/{id}` | Update a template |
| DELETE | `/api/forms/templates/{id}` | Delete a template |
| POST | `/api/forms/templates/{id}/upload` | Upload a template file |
| POST | `/api/forms/submissions` | Submit a form |
| GET | `/api/forms/submissions/mine` | Current user's submissions |
| GET | `/api/forms/submissions/approver` | Submissions awaiting the current approver |
| GET | `/api/forms/submissions/{id}` | Submission detail |
| PUT | `/api/forms/submissions/{id}` | Update/approve/reject a submission |
| POST | `/api/forms/submissions/{id}/upload` | Upload submission file |

## Support

| Method | Path | Description |
|---|---|---|
| POST | `/api/support` | Create a support ticket |
| GET | `/api/support/mine` | Current user's tickets |

## File storage

| Method | Path | Description |
|---|---|---|
| POST | `/api/storage/upload` | Upload a file |
| GET | `/api/storage/files/{filename}` | Download or view an uploaded file |

## Login sessions

| Method | Path | Description |
|---|---|---|
| GET | `/api/sessions` | List current user's sessions |
| DELETE | `/api/sessions/{id}` | Revoke one session |
| DELETE | `/api/sessions/others` | Revoke all other sessions |
| PUT | `/api/sessions/heartbeat` | Update session activity |
| PUT | `/api/sessions/current/location` | Submit opt-in browser coordinates |

## WebSocket

- Endpoint: `ws://localhost:8080/ws` with SockJS fallback.
- STOMP subscribe destination: `/topic/notifications/{userId}`.
- JWT is validated during STOMP CONNECT.

## Observability and API docs

| Method | Path | Profiles | Description |
|---|---|---|---|
| GET | `/actuator/health` | All | Health status |
| GET | `/actuator/metrics` | All | Metrics names |
| GET | `/actuator/metrics/{name}` | All | Metric detail |
| GET | `/actuator/prometheus` | All | Prometheus metrics |
| GET | `/swagger-ui.html` | local, dev | Swagger UI |
| GET | `/api-docs` | local, dev | OpenAPI JSON |
| GET | `/api-docs.yaml` | local, dev | OpenAPI YAML |
