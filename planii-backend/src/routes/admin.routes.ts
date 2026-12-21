import { Router } from 'express'
import * as AdminController from '../controllers/Admin.controller'
import { validate } from '../middleware/validate'
import { adminSetAdminSchema, adminMailSendSchema, adminMailReplySchema, adminPrioritySchema, adminMailTemplateSchema, adminMailTemplatePreviewSchema } from '../schemas'

export function adminRoutes() {
  const r = Router()
  r.get('/admin/stats', ...AdminController.stats)
  r.get('/admin/users', ...AdminController.listUsers)
  r.delete('/admin/users/:id', ...AdminController.deleteUser)
  r.patch('/admin/users/:id/admin', validate(adminSetAdminSchema), ...AdminController.setUserAdmin)
  r.get('/admin/audit', ...AdminController.audit)
  r.get('/admin/mail', ...AdminController.listMail)
  r.get('/admin/mail/:uid', ...AdminController.readMail)
  r.post('/admin/mail/send', validate(adminMailSendSchema), ...AdminController.sendMail)
  r.post('/admin/mail/:uid/reply', validate(adminMailReplySchema), ...AdminController.replyMail)
  r.get('/admin/mail-templates', ...AdminController.listMailTemplates)
  r.put('/admin/mail-templates/:lang/:key', validate(adminMailTemplateSchema), ...AdminController.saveMailTemplate)
  r.delete('/admin/mail-templates/:lang/:key', ...AdminController.resetMailTemplate)
  r.post('/admin/mail-templates/:id/preview', validate(adminMailTemplatePreviewSchema), ...AdminController.previewMailTemplate)
  r.post('/admin/mail-templates/:id/test', validate(adminMailTemplatePreviewSchema), ...AdminController.testMailTemplate)
  r.get('/admin/tasks', ...AdminController.listTasks)
  r.patch('/admin/tasks/:id/priority', validate(adminPrioritySchema), ...AdminController.setTaskPriority)
  r.get('/admin/projects', ...AdminController.listProjects)
  r.delete('/admin/projects/:id', ...AdminController.deleteProject)
  return r
}
