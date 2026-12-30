import mongoose, {Schema} from "mongoose";
import mongooseAggregatePaginate from "mongoose-aggregate-paginate-v2";

const commentSchema = new Schema({
    content: {
        type: String,
        required: true
    },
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
    parent_type: {
        type: String,
        enum: ["Comment","null"],
        default: "null"
    },
    parent_id: {
        type: Schema.Types.ObjectId,
        ref: function () {
            return this.parent_type
        },
        default: null
    },
    isdeleted: {
        type: Boolean,
        default: false
    },
    likes: {
        type: Number,
        default: 0
    },
    owner: {
        type: Schema.Types.ObjectId,
        ref: "User"
    }
}, {timestamps: true})

commentSchema.index({
    root_type: 1,
    root_id: 1,
    parent_id: 1,
    likes: -1
});

commentSchema.plugin(mongooseAggregatePaginate)

export const Comment = mongoose.model("Comment", commentSchema)
