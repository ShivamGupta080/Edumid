import {
  Controller,
  Get,
  Header,
  NotFoundException,
  Param,
  StreamableFile,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { Public } from '../../common/guards/permissions.decorator';

/**
 * PUBLIC media surface — the photo files the role apps render with
 * `Image.network` (owner ruling 2026-12-20: an uploaded photo is visible
 * immediately, on every surface, "with new link").
 *
 * `GET /api/v1/media/photos/:file` streams one file from the backend's
 * `uploads/` directory. Unguessable-by-construction: every stored name is a
 * `randomUUID()` + extension (see SchoolDataService.saveUpload /
 * PhotoProcessingWorker), so the URL is a capability token, and there is no
 * listing route. The `?v=` query the API returns on every photo URL makes the
 * immutable cache safe: a re-processed photo gets a NEW file name AND a new
 * version, so a client never shows a stale image.
 *
 * Path safety: the `:file` segment is matched against a strict whitelist and
 * resolved under `uploads/` only (no traversal, no absolute path, no
 * sub-directory). A missing file is 404 PHOTO_NOT_FOUND — never a 500.
 */
@Controller('media')
export class MediaController {
  /** GET /media/photos/:file — inline image bytes (public, UUID-named). */
  @Get('photos/:file')
  @Public()
  @Header('Cache-Control', 'public, max-age=31536000, immutable')
  photo(@Param('file') file: string): StreamableFile {
    const name = path.basename(String(file ?? ''));
    // A stored upload is `<uuid>.<ext>`; anything else (dots, slashes, an
    // encoded traversal, an empty segment) is refused before touching disk.
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]*(\.[A-Za-z0-9]+)?$/.test(name)) {
      throw new NotFoundException({ code: 'PHOTO_NOT_FOUND' });
    }
    const abs = path.resolve(process.cwd(), 'uploads', name);
    if (!abs.startsWith(path.resolve(process.cwd(), 'uploads') + path.sep) || !fs.existsSync(abs)) {
      throw new NotFoundException({ code: 'PHOTO_NOT_FOUND' });
    }
    const stat = fs.statSync(abs);
    const ext = path.extname(name).toLowerCase();
    const type =
      ext === '.png' ? 'image/png'
        : ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg'
          : ext === '.webp' ? 'image/webp'
            : 'application/octet-stream';
    return new StreamableFile(fs.createReadStream(abs), {
      type,
      disposition: `inline; filename="${name}"`,
      length: stat.size,
    });
  }
}
