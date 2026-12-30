import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
const app=express();

// app.use(cors());

app.use(cors({
    origin: process.env.CORS_ORIGIN,
    credentials: true
}));

app.use(express.json({extended: true, limit: "10kb"}));
app.use(express.urlencoded({extended: true, limit: "10kb"}));
app.use(express.static("public"));
app.use(cookieParser());


// importing router
import userRoutes from "./routes/user.routes.js";
app.use("/api/v1/users", userRoutes);

import videoRoutes from "./routes/video.routes.js";
app.use("/api/v1/videos", videoRoutes);

import tweetRoutes from  "./routes/tweet.routes.js";
app.use("/api/v1/tweets", tweetRoutes);

import likeRoutes from "./routes/like.route.js";
app.use("/api/v1/likes", likeRoutes);

import commentRoutes from "./routes/comment.routes.js";
app.use("/api/v1/comments", commentRoutes);


export {app};
