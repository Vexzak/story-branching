import { Router } from 'express';
import { supabaseAdmin } from '../supabase.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/error.js';

const router = Router();

router.use(requireAuth);

// A student-only copy of the published story data enables local play when the
// service is unavailable. The offline client uses it only after API requests
// fail; normal online progression continues through the session endpoints.
router.get('/offline-pack/:storyId', async (req, res, next) => {
  try {
    if (req.profile.role !== 'student') throw new HttpError(403, 'Only students can download story packs.');
    const { data: stories, error } = await supabaseAdmin
      .from('stories')
      .select('id, title, description, cover_image_path, background_music_path, sequence_order, unlock_after_previous, is_private, published_version_id')
      .eq('status', 'published')
      .order('sequence_order', { ascending: true })
      .order('created_at', { ascending: true });
    if (error) throw error;
    const { data: completedSessions, error: progressError } = await supabaseAdmin
      .from('game_sessions')
      .select('story_id')
      .eq('student_id', req.profile.id)
      .eq('status', 'completed');
    if (progressError) throw progressError;
    const completedIds = new Set((completedSessions ?? []).map((session) => session.story_id));
    let previousStory = null;
    const studentStories = (stories ?? []).map((story) => {
      const completed = completedIds.has(story.id);
      const unlocked = !story.is_private && (completed || !previousStory || !story.unlock_after_previous || completedIds.has(previousStory.id));
      previousStory = story;
      return { ...story, completed, unlocked };
    });
    const selectedStory = studentStories.find((story) => story.id === req.params.storyId);
    if (!selectedStory) throw new HttpError(404, 'Story not found.');
    const ids = selectedStory.published_version_id ? [selectedStory.published_version_id] : [];
    const { data: versions, error: versionError } = ids.length
      ? await supabaseAdmin.from('story_versions').select('id, content').in('id', ids)
      : { data: [], error: null };
    if (versionError) throw versionError;
    const contents = new Map((versions ?? []).map((version) => [version.id, version.content]));
    res.set('Cache-Control', 'no-store');
    res.json({ stories: [selectedStory].map((story) => ({
      ...story,
      content: story.is_private ? null : contents.get(story.published_version_id) ?? null,
    })) });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/stories
 * Published stories for students. Administrators additionally see drafts.
 */
router.get('/', async (req, res, next) => {
  try {
    let query = supabaseAdmin
      .from('stories')
      .select('id, title, description, cover_image_path, background_music_path, status, sequence_order, unlock_after_previous, is_private, created_at, updated_at')
      .order('sequence_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (req.profile.role !== 'admin') {
      query = query.eq('status', 'published');
    }

    const { data, error } = await query;
    if (error) throw error;

    const stories = data ?? [];
    if (req.profile.role !== 'student') {
      res.json({ stories });
      return;
    }

    const { data: completedSessions, error: progressError } = await supabaseAdmin
      .from('game_sessions')
      .select('story_id')
      .eq('student_id', req.profile.id)
      .eq('status', 'completed');
    if (progressError) throw progressError;
    const completedIds = new Set((completedSessions ?? []).map((session) => session.story_id));
    let previousStory = null;
    const studentStories = stories.map((story) => {
      const completed = completedIds.has(story.id);
      const unlocked = !story.is_private && (completed || !previousStory || !story.unlock_after_previous || completedIds.has(previousStory.id));
      previousStory = story;
      return { ...story, completed, unlocked };
    });

    res.json({ stories: studentStories });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/stories/:storyId
 * Returns the story metadata plus the immutable published version content that
 * gameplay renders from.
 */
router.get('/:storyId', async (req, res, next) => {
  try {
    const { storyId } = req.params;

    const { data: story, error } = await supabaseAdmin
      .from('stories')
      .select('id, title, description, cover_image_path, background_music_path, status, is_private, published_version_id')
      .eq('id', storyId)
      .maybeSingle();

    if (error) throw error;
    if (!story) throw new HttpError(404, 'Story not found.');

    if (story.is_private && req.profile.role === 'student') {
      throw new HttpError(403, 'Hindi pa pinahihintulutan ng admin ang kuwentong ito.');
    }

    if (story.status !== 'published' && req.profile.role !== 'admin') {
      throw new HttpError(404, 'Story not found.');
    }

    let content = null;
    if (story.published_version_id) {
      const { data: version, error: versionError } = await supabaseAdmin
        .from('story_versions')
        .select('id, version_number, content, published_at')
        .eq('id', story.published_version_id)
        .maybeSingle();

      if (versionError) throw versionError;
      content = version ?? null;
    }

    res.json({ story, version: content });
  } catch (err) {
    next(err);
  }
});

export default router;
