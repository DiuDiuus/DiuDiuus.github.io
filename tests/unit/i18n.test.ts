import { describe, expect, it } from 'vitest';
import { langFromPath, locText, switchLangPath, TABS, tabPath } from '../../src/i18n/utils';
import { countLabel, t } from '../../src/i18n/ui';

describe('locText', () => {
  it('returns English when Korean is missing', () => {
    expect(locText({ title: 'A', body: 'B' }, undefined, 'ko')).toEqual({ title: 'A', body: 'B' });
  });
  it('overrides only the Korean fields that are present', () => {
    expect(locText({ title: 'A', body: 'B' }, { title: '가' }, 'ko')).toEqual({ title: '가', body: 'B' });
  });
  it('ignores empty Korean strings', () => {
    expect(locText({ title: 'A', body: 'B' }, { title: '', body: '나' }, 'ko')).toEqual({ title: 'A', body: '나' });
  });
  it('always returns English for en', () => {
    expect(locText({ title: 'A' }, { title: '가' }, 'en')).toEqual({ title: 'A' });
  });
});

describe('paths', () => {
  it('maps tabs to URLs per language', () => {
    expect(tabPath('about', 'en')).toBe('/');
    expect(tabPath('about', 'ko')).toBe('/ko/');
    expect(tabPath('projects', 'en')).toBe('/projects/');
    expect(tabPath('projects', 'ko')).toBe('/ko/projects/');
  });
  it('switches the language while keeping the tab', () => {
    expect(switchLangPath('/projects/', 'ko')).toBe('/ko/projects/');
    expect(switchLangPath('/ko/research/', 'en')).toBe('/research/');
    expect(switchLangPath('/', 'ko')).toBe('/ko/');
    expect(switchLangPath('/ko/', 'en')).toBe('/');
    expect(switchLangPath('/ko/projects/', 'ko')).toBe('/ko/projects/');
  });
  it('reads the language from a path', () => {
    expect(langFromPath('/ko/experience/')).toBe('ko');
    expect(langFromPath('/experience/')).toBe('en');
  });
  it('adds Contact as the last tab', () => {
    expect(tabPath('contact', 'en')).toBe('/contact/');
    expect(tabPath('contact', 'ko')).toBe('/ko/contact/');
    expect(switchLangPath('/ko/contact/', 'en')).toBe('/contact/');
    expect(TABS.at(-1)).toBe('contact');
  });
});

describe('contact copy', () => {
  it('keeps the Contact menu label in English on Korean pages', () => {
    expect(t('ko', 'nav.contact')).toBe('Contact');
  });
  it('has exactly one {email} slot in the reply line', () => {
    for (const lang of ['en', 'ko'] as const) {
      expect(t(lang, 'sentReply').split('{email}').length - 1, lang).toBe(1);
    }
  });
  it('uses the agreed wording', () => {
    expect(t('en', 'sending')).toBe('Sending…');
    expect(t('en', 'sentReply')).toBe("I'll reply to {email}.");
    expect(t('ko', 'sentReply')).toBe('{email}로 답장할게요.');
    expect(t('ko', 'contactSub')).toBe('채용, 협업, 질문 모두 좋아요. 메시지는 제 메일로 바로 와요.');
  });
});

describe('ui strings', () => {
  it('translates navigation labels', () => {
    expect(t('en', 'nav.projects')).toBe('Projects');
    expect(t('ko', 'nav.projects')).toBe('Projects'); // menu stays English on Korean pages
    expect(t('ko', 'skills')).toBe('기술');
  });
});

describe('new labels', () => {
  it('counts projects in each language', () => {
    expect(countLabel('en', 5)).toBe('5 projects');
    expect(countLabel('ko', 5)).toBe('프로젝트 5개');
    expect(t('ko', 'focus')).toBe('연구');
  });
  it('says "1 project", not "1 projects"', () => {
    expect(countLabel('en', 1)).toBe('1 project');
    expect(countLabel('ko', 1)).toBe('프로젝트 1개');
  });
});
