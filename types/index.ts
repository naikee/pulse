import type {
  Profile,
  User,
  Follow,
  Post,
  Media,
  PostType,
} from "@prisma/client";

export type ProfileWithUser = Profile & {
  user: Pick<User, "id" | "emailVerified" | "createdAt">;
};

export type ProfilePublic = Pick<
  Profile,
  "id" | "username" | "displayName" | "bio" | "website" | "location" | "avatarUrl" | "bannerUrl" | "isVerified" | "isProtected" | "followersCount" | "followingCount" | "postsCount" | "likesCount" | "createdAt"
> & {
  userId: string;
};

export type FollowWithFollower = Follow & {
  follower: Pick<Profile, "username" | "displayName" | "avatarUrl" | "isVerified">;
};

export type FollowWithFollowing = Follow & {
  following: Pick<Profile, "username" | "displayName" | "avatarUrl" | "isVerified">;
};

export type PostSummary = Pick<Post, "id" | "content" | "type" | "likeCount" | "replyCount" | "repostCount" | "createdAt" | "authorId"> & {
  author: Pick<Profile, "username" | "displayName" | "avatarUrl" | "isVerified">;
};

export interface ProfileStats {
  posts: number;
  followers: number;
  following: number;
}

export interface PaginatedResult<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

export type FeedPostMedia = Pick<Media, "id" | "url" | "type" | "width" | "height">;

export interface FeedPostAuthor {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isVerified: boolean;
}

export interface FeedPost {
  id: string;
  content: string | null;
  type: PostType;
  sensitiveType: "SENSITIVE" | "NSFW" | "SPOILER" | null;
  likeCount: number;
  repostCount: number;
  quoteCount: number;
  replyCount: number;
  bookmarkCount: number;
  viewCount: number;
  createdAt: string;
  editedAt: string | null;
  author: FeedPostAuthor;
  media: FeedPostMedia[];
  likedByMe: boolean;
  repostedByMe: boolean;
  bookmarkedByMe: boolean;
}

export interface FeedPage {
  data: FeedPost[];
  meta: {
    nextCursor: string | null;
    hasMore: boolean;
    count: number;
    tab: string;
  };
}

export interface ListSummary {
  id: string;
  name: string;
  description: string | null;
  isPrivate: boolean;
  memberCount: number;
  createdAt: string;
  updatedAt: string;
  owner: FeedPostAuthor;
  isOwner: boolean;
  isMember: boolean;
}

export interface ListMemberWithProfile {
  id: string;
  listId: string;
  userId: string;
  createdAt: string;
  user: FeedPostAuthor;
}

export interface ListDetail {
  id: string;
  name: string;
  description: string | null;
  isPrivate: boolean;
  memberCount: number;
  createdAt: string;
  updatedAt: string;
  ownerId: string;
  owner: FeedPostAuthor;
  isOwner: boolean;
  isMember: boolean;
}

export interface CommunitySummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  avatarUrl: string | null;
  bannerUrl: string | null;
  visibility: "PUBLIC" | "PRIVATE" | "HIDDEN";
  memberCount: number;
  postCount: number;
  createdAt: string;
  updatedAt: string;
  owner: FeedPostAuthor;
  isOwner: boolean;
  isMember: boolean;
  myRole: "MEMBER" | "MODERATOR" | "ADMIN" | null;
}

export interface CommunityDetail {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  avatarUrl: string | null;
  bannerUrl: string | null;
  visibility: "PUBLIC" | "PRIVATE" | "HIDDEN";
  memberCount: number;
  postCount: number;
  createdAt: string;
  updatedAt: string;
  ownerId: string;
  owner: FeedPostAuthor;
  isOwner: boolean;
  isMember: boolean;
  myRole: "MEMBER" | "MODERATOR" | "ADMIN" | null;
  rules: { id: string; text: string; position: number }[];
}

export interface CommunityMemberWithProfile {
  id: string;
  communityId: string;
  userId: string;
  role: "MEMBER" | "MODERATOR" | "ADMIN";
  isMuted: boolean;
  joinedAt: string;
  user: FeedPostAuthor;
}

export interface CommunityPin {
  id: string;
  postId: string;
  createdAt: string;
  post: FeedPost;
}

export interface SearchUser {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isVerified: boolean;
  isProtected: boolean;
  followersCount: number;
  isFollowing: boolean;
}

export interface SearchHashtag {
  name: string;
  postCount: number;
  lastUsedAt: string;
}

export interface TrendingHashtag {
  name: string;
  postCount: number;
  lastUsedAt: string;
}

export interface SuggestedUser {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isVerified: boolean;
  followersCount: number;
  isFollowing: boolean;
}

export interface ModerationUser {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isVerified: boolean;
  createdAt: string;
}
