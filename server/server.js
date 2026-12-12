import express from "express";
import RateLimit from "express-rate-limit";
import {fileURLToPath} from "url";
import path, {dirname} from "path";
import http from "http";
import fs from "fs";

import {getClientIp, getRateLimitKey} from "./client-ip.js";
import {buildRobotsTxt, buildSitemap, resolveSitemapOrigin} from "./sitemap.js";
import {injectDeploymentOrigin} from "./shell.js";

export default class PairDropServer {

    constructor(conf) {
        const app = express();

        if (conf.rateLimit) {
            const limiter = RateLimit({
                windowMs: 5 * 60 * 1000, // 5 minutes
                max: 1000, // Limit each IP to 1000 requests per `window` (here, per 5 minutes)
                message: 'Too many requests from this IP Address, please try again after 5 minutes.',
                standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
                legacyHeaders: false, // Disable the `X-RateLimit-*` headers
                // Use the same trusted-source resolution as the WS server. Do
                // not let Express derive a different address from headers.
                keyGenerator: request => getRateLimitKey(getClientIp(request, conf.trustProxy)),
            })

            app.use(limiter);
            // ensure correct client ip and not the ip of the reverse proxy is used for rate limiting
            // see https://express-rate-limit.mintlify.app/guides/troubleshooting-proxy-issues
            // TRUST_PROXY is read by getClientIp; Express' own `trust proxy` is not used.

            if (!conf.debugMode) {
                console.log("Use DEBUG_MODE=true to verify the trusted client IP at /ip.");
            }
        }

        const __filename = fileURLToPath(import.meta.url);
        const __dirname = dirname(__filename);

        const publicPathAbs = path.join(__dirname, '../public');

        // Crawlers only learn about /sitemap.xml through this file, so it is
        // generated from the same request origin rather than served as a static
        // asset. Registering it before the static mount keeps a future asset of
        // the same name from silently shadowing the generated one.
        app.get('/robots.txt', (req, res) => {
            const origin = resolveSitemapOrigin(req, conf.trustProxy);
            res.type('text/plain');
            // Keep the freshness the static asset had: crawlers revalidate and
            // the response stays cacheable per host.
            res.set('Cache-Control', 'public, max-age=0');
            res.send(buildRobotsTxt(origin));
        });

        // The shell carries absolute URLs that name the deployment (canonical, og:url,
        // JSON-LD url). Serve them from the request origin, like the sitemap and
        // robots.txt above, so a container publishes its own address instead of the
        // public default held by the file. Registered before the static mount: a shell
        // served by express.static would keep the default origin.
        app.get(['/', '/index.html'], (req, res, next) => {
            fs.readFile(path.join(publicPathAbs, 'index.html'), 'utf8', (error, html) => {
                if (error) {
                    // The static mount already handles a missing shell; keep its behavior.
                    console.warn(`Serving the shell without a deployment origin: ${error.message}`);
                    next();
                    return;
                }

                res.type('html');
                // Keep the freshness the static shell had: cacheable per host, but the
                // browser has to revalidate.
                res.set('Cache-Control', 'public, max-age=0');
                res.send(injectDeploymentOrigin(html, resolveSitemapOrigin(req, conf.trustProxy)));
            });
        });

        app.use(express.static(publicPathAbs));

        // Read the shell once instead of on every sitemap request.
        let sitemapLastmod = null;
        try {
            sitemapLastmod = fs.statSync(path.join(publicPathAbs, "index.html")).mtime.toISOString().slice(0, 10);
        } catch (error) {
            console.warn(`Sitemap lastmod is unavailable because public/index.html could not be read: ${error.message}`);
        }

        if (conf.debugMode && conf.rateLimit) {
            console.debug("\n");
            console.debug("----DEBUG RATE_LIMIT----")
            console.debug("Open '/ip' to verify the trusted client IP. Set TRUST_PROXY to the number of trusted reverse proxies.")
            app.get('/ip', (req, res) => {
                res.send(getClientIp(req, conf.trustProxy));
            })
        }

        // By default, clients connecting to your instance use the signaling server of your instance to connect to other devices.
        // By using `WS_SERVER`, you can host an instance that uses another signaling server.
        app.get('/config', (req, res) => {
            res.send({
                signalingServer: conf.signalingServer,
                buttons: conf.buttons
            });
        });

        // A sitemap needs absolute URLs, so build it from the origin this
        // request reached us on instead of a build-time domain.
        app.get('/sitemap.xml', (req, res) => {
            const origin = resolveSitemapOrigin(req, conf.trustProxy);
            if (!origin) {
                res.status(400).type('text/plain').send('Invalid Host header');
                return;
            }

            res.type('application/xml');
            res.set('Cache-Control', 'public, max-age=3600');
            res.send(buildSitemap(origin, sitemapLastmod));
        });

        app.use((req, res) => {
            res.redirect(301, '/');
        });

        app.get('/', (req, res) => {
            res.sendFile('index.html');
            console.log(`Serving client files from:\n${publicPathAbs}`)
        });

        const hostname = conf.localhostOnly ? '127.0.0.1' : null;
        const server = http.createServer(app);

        server.listen(conf.port, hostname);

        server.on('error', (err) => {
            if (err.code === 'EADDRINUSE') {
                console.error(err);
                console.info("Error EADDRINUSE received, exiting process without restarting process...");
                process.exit(1)
            }
        });

        this.server = server
    }
}