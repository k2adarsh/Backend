import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import mongoose from "mongoose";
import { DB_NAME } from "../src/constants.js";
import { User } from "../src/models/user.model.js";
import { Video } from "../src/models/video.model.js";
import { Subscription } from "../src/models/subscription.model.js";

const password = "Test1234";
const database = process.env.VIDEOTUBE_DB_NAME || DB_NAME;
const legacyDatabase = "videotube_seed";
const numbers = [
    "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight",
    "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen",
];

function fixtureId(collection, index, version = 2) {
    const key = `videotube-seed-v${version}/${collection}/${index}`;
    const hex = createHash("sha256").update(key).digest("hex").slice(0, 24);
    return new mongoose.Types.ObjectId(hex);
}

async function saveMissing(Model, fixtures) {
    const filter = { _id: { $in: fixtures.map(({ _id }) => _id) } };
    const existing = await Model.find(filter).select("_id").lean();
    const existingIds = new Set(existing.map(({ _id }) => String(_id)));
    for (const fixture of fixtures) {
        if (!existingIds.has(String(fixture._id))) {
            await fixture.save({ timestamps: false });
        }
    }
    return Model.find(filter);
}

async function removeOldFixtures(db) {
    let removed = 0;
    // The original seeder used these exact IDs, so names and titles are never used for deletion.
    for (const [collection, count] of [["subscriptions", 60], ["videos", 50], ["users", 15]]) {
        const ids = Array.from({ length: count }, (_, index) => fixtureId(collection, index, 1));
        const result = await db.collection(collection).deleteMany({ _id: { $in: ids } });
        removed += result.deletedCount;
    }
    console.log(`Removed ${removed} original fixtures from ${db.databaseName}.`);
}

async function seed() {
    if (!process.env.MONGODB_URI) throw new Error("Set MONGODB_URI before running the seed.");
    if (process.env.NODE_ENV === "production") throw new Error("Run the seed in a test environment.");

    const { images, video } = JSON.parse(await readFile(new URL("./seed-media.json", import.meta.url), "utf8"));
    const landscapeImages = images.filter(({ width, height }) => width > height);
    const today = Date.now();
    const day = 24 * 60 * 60 * 1000;

    const users = numbers.map((name, index) => {
        const username = `user${index + 1}`;
        const avatar = images[index % images.length];
        const cover = landscapeImages[index % landscapeImages.length];
        return new User({
            _id: fixtureId("users", index),
            username,
            email: `${username}@gmail.com`,
            fullName: `User ${name}`,
            password,
            avatar: avatar.url,
            avatarPublicId: avatar.publicId,
            ...(index % 2 === 0 && { coverImage: cover.url, coverImagePublicId: cover.publicId }),
            createdAt: new Date(today - (90 - index) * day),
            updatedAt: new Date(today - (90 - index) * day),
        });
    });

    const videos = Array.from({ length: 50 }, (_, index) => {
        const number = index + 1;
        const thumbnail = landscapeImages[index % landscapeImages.length];
        return new Video({
            _id: fixtureId("videos", index),
            title: `Video ${number}`,
            description: `This is video ${number}`,
            owner: users[index % users.length]._id,
            views: number * 100,
            visibility: ["public", "private", "unlisted"][index % 3],
            videoFile: video.url,
            videoPublicId: video.publicId,
            duration: video.duration,
            thumbnail: thumbnail.url,
            thumbnailPublicId: thumbnail.publicId,
            createdAt: new Date(today - (50 - index) * day),
            updatedAt: new Date(today - (50 - index - index % 2) * day),
        });
    });

    const subscriptions = users.flatMap((user, index) => [1, 2, 3, 4].map((offset) => new Subscription({
        _id: fixtureId("subscriptions", index * 4 + offset - 1),
        subscriber: user._id,
        channel: users[(index + offset) % users.length]._id,
        createdAt: new Date(today - (30 - index - offset) * day),
        updatedAt: new Date(today - (30 - index - offset) * day),
    })));
    for (const [index, user] of users.entries()) {
        if (index % 5 !== 0) {
            user.watchHistory = [videos[index * 3]._id, videos[index * 3 + 3]._id];
        }
    }
    await Promise.all([...users, ...videos, ...subscriptions].map((fixture) => fixture.validate()));

    await mongoose.connect(process.env.MONGODB_URI, { dbName: database, serverSelectionTimeoutMS: 10000 });
    const conflict = await User.exists({
        _id: { $nin: users.map(({ _id }) => _id) },
        $or: [
            { username: { $in: users.map(({ username }) => username) } },
            { email: { $in: users.map(({ email }) => email) } },
        ],
    });
    if (conflict) throw new Error("An existing account already uses a seed username or email.");

    const savedUsers = await saveMissing(User, users);
    const savedVideos = await saveMissing(Video, videos);
    const savedSubscriptions = await saveMissing(Subscription, subscriptions);
    assert.deepEqual([savedUsers.length, savedVideos.length, savedSubscriptions.length], [15, 50, 60]);
    const userIds = new Set(savedUsers.map(({ _id }) => String(_id)));
    const videoIds = new Set(savedVideos.map(({ _id }) => String(_id)));
    for (const user of savedUsers) {
        assert(await user.comparePassword(password), `Incorrect password for ${user.username}`);
        assert(user.watchHistory.every((id) => videoIds.has(String(id))));
    }
    assert(savedVideos.every(({ owner }) => userIds.has(String(owner))));
    assert.deepEqual(new Set(savedVideos.map(({ visibility }) => visibility)), new Set(["public", "private", "unlisted"]));
    const pairs = new Set();
    for (const { subscriber, channel } of savedSubscriptions) {
        assert(userIds.has(String(subscriber)) && userIds.has(String(channel)));
        assert.notEqual(String(subscriber), String(channel));
        pairs.add(`${subscriber}/${channel}`);
    }
    assert.equal(pairs.size, 60);

    for (const name of new Set([database, legacyDatabase])) {
        await removeOldFixtures(mongoose.connection.getClient().db(name));
    }
    console.log(`Verified in ${database}: 15 users, 50 videos, 60 subscriptions.`);
    for (const { title, visibility, _id } of videos.slice(0, 3)) {
        console.log(`${title} (${visibility}): ${_id}`);
    }
}

try {
    await seed();
} catch (error) {
    const message = error.message.replace(/mongodb(?:\+srv)?:\/\/[^\s]+/gi, "[MongoDB URI]");
    console.error(`Seed failed: ${message}`);
    process.exitCode = 1;
} finally {
    await mongoose.disconnect();
}
