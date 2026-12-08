-- AlterTable
ALTER TABLE "users" ADD COLUMN "favoriteGenres" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateIndex
CREATE INDEX "reviews_watchedAt_idx" ON "reviews"("watchedAt");

-- CreateIndex
CREATE INDEX "notifications_userId_actorId_type_idx" ON "notifications"("userId", "actorId", "type");

-- CreateTable
CREATE TABLE "user_featured_movies" (
    "userId" TEXT NOT NULL,
    "movieId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "user_featured_movies_pkey" PRIMARY KEY ("userId","movieId")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_featured_movies_userId_position_key" ON "user_featured_movies"("userId", "position");

-- CreateIndex
CREATE INDEX "user_featured_movies_userId_position_idx" ON "user_featured_movies"("userId", "position");

-- AddForeignKey
ALTER TABLE "user_featured_movies" ADD CONSTRAINT "user_featured_movies_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_featured_movies" ADD CONSTRAINT "user_featured_movies_movieId_fkey" FOREIGN KEY ("movieId") REFERENCES "movies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
