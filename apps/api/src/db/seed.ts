import { categoryInput, projectInput } from '@portfolio/shared';
import { Project } from '../projects/project.entity.js';
import { Category } from '../store/category.entity.js';
import dataSource from './data-source.js';
import categories from './seed/categories.json' with { type: 'json' };
import projects from './seed/projects.json' with { type: 'json' };

const db = await dataSource.initialize();
// Only fills an empty table, so running it again never overwrites edits made in the admin.
if ((await db.manager.count(Category)) === 0)
  await db.manager.insert(
    Category,
    categories.map((c) => categoryInput.parse(c)),
  );
if ((await db.manager.count(Project)) === 0)
  await db.manager.insert(
    Project,
    projects.map((p) => projectInput.parse(p)),
  );
console.log('Categories:', await db.manager.count(Category), 'Projects:', await db.manager.count(Project));
await db.destroy();
