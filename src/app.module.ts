import { Module } from '@nestjs/common';
import { GameCatalogModule } from './modules/game-catalog/game-catalog.module';
import { GameJournalModule } from './modules/game-journal/game-journal.module';
import { IdentityAccessModule } from './modules/identity-access/identity-access.module';

@Module({
  imports: [IdentityAccessModule, GameCatalogModule, GameJournalModule],
})
export class AppModule {}
