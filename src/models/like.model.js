import mongoose, {Schema} from "mongoose";

const likeSchema = new Schema({
    root_type: {
        type: String,
        enum: ["Video", "Tweet"],
        required: true
    },
    root_id: {
        type: Schema.Types.ObjectId,
        ref: function () {
            return this.root_type
        },
        required: true
    },
    target_type: {
        type: String,
        enum: ["Video","Comment","Tweet"],
        requied: true
    },
    target_id: {
        type: Schema.Types.ObjectId,
        ref: function () {
            return this.target_type
        },
        required: true
    },
    likedBy: {
        type: Schema.Types.ObjectId,
        ref: "User"
    }
}, {timestamps: true})

likeSchema.index({
    root_type: 1,
    root_id: 1,
    target_type: 1,
    target_id: 1,
    likedBy: 1
}, { unique: true });

export const Like = mongoose.model("Like", likeSchema)
