# About Page Customization Guide

## 🎯 What You Need to Update

Your new About page is live at `/about` with GitHub Issues as the primary contact method!

### 1. Update Contact Information

**File**: `/src/app/about/page.tsx`

**Lines to change**:
- **Line 81**: Replace `YOUR_GITHUB_USERNAME` with your actual GitHub username
- **Line 96 & 102**: Replace `YOUR_EMAIL@example.com` with your actual email

**Example**:
```tsx
// Line 81
href="https://github.com/johnsmith/lyricsleap/issues"

// Lines 96 & 102
href="mailto:john@example.com"
YOUR_EMAIL@example.com → john@example.com
```

### 2. Update Personal Introduction

**File**: `/src/app/about/page.tsx`

**Lines 42-61**: Customize the introduction to tell your story
- Why you built LyricsLeap
- How long you've been working on it
- What inspired you

### 3. GitHub Setup

#### Create Your GitHub Repository:

1. Go to https://github.com/new
2. Repository name: `lyricsleap`
3. Description: "Learn languages through interactive lyrics and stories"
4. Choose: **Public** (recommended) or **Private**
5. ✅ Add a README file
6. Create repository

#### Enable GitHub Issues:

1. Go to your repo → Settings → Features
2. ✅ Ensure "Issues" is checked
3. Done! Users can now report bugs at `github.com/YOUR_USERNAME/lyricsleap/issues`

#### Issue Templates (Already Created!):

The templates are ready in `.github/ISSUE_TEMPLATE/`:
- `bug_report.md` - Structured bug reports
- `feature_request.md` - Feature suggestions

These will automatically show when users click "New Issue" on GitHub!

### 4. Add Release Notes

**File**: `/src/data/release-notes.ts`

To add a new release, add to the top of the array:

```typescript
export const RELEASES: Release[] = [
  {
    version: "1.1.0",  // New version
    date: "February 15, 2025",
    features: [
      "New language support for French",
      "Dark mode toggle",
    ],
    improvements: [
      "Faster translation processing",
      "Better mobile layout",
    ],
    bugFixes: [
      "Fixed flashcard export issue",
    ]
  },
  // ... previous releases stay below
];
```

### 5. Optional: Add Support Links

**File**: `/src/app/about/page.tsx`

**Lines 155-171**: The "Support This Project" section

You can add donation links:
```tsx
<a
  href="https://ko-fi.com/yourname"
  target="_blank"
  rel="noopener noreferrer"
  className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
>
  ☕ Buy me a coffee
</a>
```

## 📝 Must Replace These Placeholders

❗ **Critical**:
- `YOUR_GITHUB_USERNAME` (line 81 in about/page.tsx)
- `YOUR_EMAIL@example.com` (lines 96 & 102 in about/page.tsx)

🔧 **Should Customize**:
- Personal introduction (lines 42-61)
- Availability text (line 109)

## 🚀 After Customization

1. **Test locally**: Visit `http://localhost:3000/about`
2. **Update release notes**: Edit `/src/data/release-notes.ts` when you ship updates
3. **Monitor GitHub Issues**: Check your repo's Issues tab for user feedback

## 📱 What You've Got

✅ GitHub Issues as primary contact (prevents duplicate reports)
✅ Email for private feedback
✅ Professional issue templates (bug reports & features)
✅ Collapsible release notes
✅ Responsive design
✅ Personal, friendly tone

## 🐛 GitHub Benefits

**Users can**:
- Search existing issues before reporting
- See what's being worked on
- Upvote features they want
- Get notified when issues are resolved

**You get**:
- Organized feedback in one place
- Better bug reports with templates
- Public changelog of improvements
- Community collaboration

---

**Next Step**: Replace the 3 placeholders above and you're ready to publish! 🚀
