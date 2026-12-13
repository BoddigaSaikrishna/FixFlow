const preferenceByType = Object.freeze({
  assignment: 'assignments',
  status_change: 'statusChanges',
  comment: 'comments',
})

function referenceId(value) {
  return value?._id || value?.id || value || null
}

async function createNotifications({
  actorId,
  issueId,
  NotificationModel,
  recipientIds,
  type,
  UserModel,
}) {
  const uniqueRecipients = new Set(
    recipientIds
      .filter(Boolean)
      .map((recipientId) => String(referenceId(recipientId))),
  )
  uniqueRecipients.delete(String(referenceId(actorId)))

  for (const recipientId of uniqueRecipients) {
    const recipient = await UserModel.findById(recipientId)
    if (!recipient || recipient.notificationPreferences?.[preferenceByType[type]] === false) {
      continue
    }

    await NotificationModel.create({
      recipient: recipientId,
      issue: referenceId(issueId),
      actor: referenceId(actorId),
      type,
      readAt: null,
    })
  }
}

module.exports = { createNotifications, referenceId }
