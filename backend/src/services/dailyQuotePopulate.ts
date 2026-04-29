export const dailyQuotePopulate: any[] = [
    { path: "comments.userId", select: "firstName lastName avatar" },
    { path: "comments.replies.userId", select: "firstName lastName avatar" },
    { path: "likedBy", select: "firstName lastName avatar" },
    { path: "savedBy", select: "firstName lastName avatar" },
];