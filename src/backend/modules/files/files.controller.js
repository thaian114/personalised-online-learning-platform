// File uploads stored on disk (UPLOAD_DIR, default ./uploads — mount a volume in production).
// Upload: POST /api/files?purpose=submission|lesson-video&filename=name.ext  (raw binary body)
// Download: GET /api/files/:id   (lesson files — video and materials — are readable by anyone
// with the unguessable id so <video> and material links work; submissions require the owner, an
// instructor or an admin).
import express, { Router } from 'express';
import { existsSync, mkdirSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { basename, extname, join, resolve } from 'node:path';
import crypto from 'node:crypto';
import prisma from '../../db/prisma.js';
import { requireAuth } from '../../middleware/auth.js';

const router = Router();
const UPLOAD_DIR = resolve(process.env.UPLOAD_DIR || 'uploads');

const RULES = {
  submission: {
    roles: ['student', 'instructor', 'admin'],
    maxBytes: 10 * 1024 * 1024,
    types: {
      '.pdf': 'application/pdf',
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    },
  },
  'lesson-video': {
    roles: ['instructor', 'admin'],
    maxBytes: 100 * 1024 * 1024,
    types: { '.mp4': 'video/mp4', '.webm': 'video/webm' },
  },
  // Downloadable lesson materials.
  'lesson-material': {
    roles: ['instructor', 'admin'],
    maxBytes: 30 * 1024 * 1024,
    types: {
      '.txt': 'text/plain; charset=utf-8',
      '.pdf': 'application/pdf',
      '.doc': 'application/msword',
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      '.ppt': 'application/vnd.ms-powerpoint',
      '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    },
  },
};

const PUBLIC_PURPOSES = new Set(['lesson-video', 'lesson-material']);

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

// Light signature check so a renamed file of another type is rejected.
function looksLike(ext, buf) {
  if (ext === '.pdf') return buf.subarray(0, 5).toString('latin1') === '%PDF-';
  if (ext === '.docx' || ext === '.pptx') return buf[0] === 0x50 && buf[1] === 0x4b; // ZIP container
  if (ext === '.doc' || ext === '.ppt') return buf.readUInt32BE(0) === 0xd0cf11e0; // OLE2 container
  if (ext === '.txt') return !buf.subarray(0, 8192).includes(0); // text has no NUL bytes
  if (ext === '.mp4') return buf.subarray(4, 8).toString('latin1') === 'ftyp';
  if (ext === '.webm') return buf.readUInt32BE(0) === 0x1a45dfa3;
  return false;
}

router.post(
  '/files',
  requireAuth,
  express.raw({ type: () => true, limit: '101mb' }),
  async (req, res, next) => {
    try {
      const purpose = String(req.query.purpose || '');
      const rule = RULES[purpose];
      if (!rule) throw httpError(400, 'Loại tệp tải lên không hợp lệ');
      if (!rule.roles.includes(req.user.role)) throw httpError(403, 'Bạn không có quyền tải loại tệp này');

      const filename = basename(String(req.query.filename || 'file')).slice(0, 150);
      const ext = extname(filename).toLowerCase();
      const mimeType = rule.types[ext];
      if (!mimeType) throw httpError(400, `Chỉ nhận: ${Object.keys(rule.types).join(', ')}`);

      const body = req.body;
      if (!Buffer.isBuffer(body) || body.length === 0) throw httpError(400, 'Tệp đang trống');
      if (body.length > rule.maxBytes) throw httpError(413, 'Tệp vượt quá dung lượng cho phép');
      if (!looksLike(ext, body)) throw httpError(400, 'Nội dung tệp không khớp với định dạng');

      mkdirSync(UPLOAD_DIR, { recursive: true });
      const stored = `${crypto.randomUUID()}${ext}`;
      await writeFile(join(UPLOAD_DIR, stored), body);
      const file = await prisma.storedFile.create({
        data: { ownerId: req.user.id, purpose, filename, mimeType, size: body.length, path: stored },
      });
      res.status(201).json({
        success: true,
        data: { id: file.id, filename, size: file.size, mimeType, url: `/api/files/${file.id}` },
      });
    } catch (error) {
      next(error);
    }
  },
);

router.get('/files/:id', async (req, res, next) => {
  try {
    const file = await prisma.storedFile.findUnique({ where: { id: req.params.id } });
    if (!file) throw httpError(404, 'Không tìm thấy tệp');
    if (!PUBLIC_PURPOSES.has(file.purpose)) {
      if (!req.user) throw httpError(401, 'Cần đăng nhập để tải tệp');
      const allowed =
        req.user.id === file.ownerId || req.user.role === 'instructor' || req.user.role === 'admin';
      if (!allowed) throw httpError(403, 'Bạn không có quyền xem tệp này');
    }
    const fullPath = join(UPLOAD_DIR, basename(file.path));
    if (!existsSync(fullPath)) throw httpError(404, 'Tệp không còn trên máy chủ');
    // sendFile supports HTTP Range requests, which <video> needs for seeking.
    res.sendFile(fullPath, {
      headers: {
        'Content-Type': file.mimeType,
        'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': `${file.mimeType === 'application/pdf' || file.purpose === 'lesson-video' ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(file.filename)}`,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;