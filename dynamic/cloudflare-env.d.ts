declare namespace Cloudflare {
  interface Env {
    GUIDE_MAIL_SECRET?: string;
    GUIDE_ADMIN_EMAIL?: string; DB: D1Database; BUCKET: R2Bucket;
  }
}
