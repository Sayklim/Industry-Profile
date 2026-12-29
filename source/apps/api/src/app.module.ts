import { Module } from "@nestjs/common";
import { APP_FILTER, APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { CoreModule } from "./common/core.module.js";
import { ErrorFilter } from "./common/errors.js";
import { KvService } from "./common/kv.js";
import { KvThrottlerStorage } from "./common/throttle-store.js";
import { AuthController } from "./auth/auth.controller.js";
import { AuthGuard } from "./auth/auth.guard.js";
import { SessionService } from "./auth/session.service.js";
import { MiscController } from "./docs/misc.controller.js";
import { NewsController } from "./docs/news.controller.js";
import { ProfilesController } from "./docs/profiles.controller.js";
import { SiteController } from "./docs/site.controller.js";
import { SetupController } from "./setup/setup.controller.js";
import { UploadsController } from "./uploads/uploads.controller.js";
import { UsersController } from "./users/users.controller.js";

@Module({
  imports: [
    CoreModule,
    ThrottlerModule.forRootAsync({
      imports: [CoreModule], inject: [KvService],
      useFactory: (kvs: KvService) => ({ throttlers: [{ name: "default", ttl: 60_000, limit: 600 }], storage: new KvThrottlerStorage(kvs) }),
    }),
  ],
  controllers: [AuthController, ProfilesController, SiteController, NewsController, MiscController, UsersController, UploadsController, SetupController],
  providers: [
    SessionService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_FILTER, useClass: ErrorFilter },
  ],
})
export class AppModule {}
