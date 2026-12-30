from django.core.management.base import BaseCommand
from django.utils.text import slugify
from ai_engine.skill_normalizer import SKILL_TAXONOMY, TAXONOMY_VERSION
from candidates.models import Skill, SkillAlias


class Command(BaseCommand):
    help = "Seed the curated versioned skill taxonomy and aliases into the database."

    def handle(self, *args, **options):
        created_skills = 0
        created_aliases = 0
        for name, meta in SKILL_TAXONOMY.items():
            skill, created = Skill.objects.update_or_create(
                name=name,
                defaults={
                    "slug": slugify(name.replace("+", "plus").replace("#", "sharp").replace(".", "dot")) or name.lower(),
                    "category": meta.get("category", "other"),
                    "version": TAXONOMY_VERSION,
                    "is_active": True,
                },
            )
            if created:
                created_skills += 1
            for alias in meta.get("aliases", []):
                _, a_created = SkillAlias.objects.get_or_create(
                    alias=alias,
                    defaults={"skill": skill},
                )
                if a_created:
                    created_aliases += 1
        self.stdout.write(
            self.style.SUCCESS(
                f"Taxonomy v{TAXONOMY_VERSION} seeded: {created_skills} new skills, {created_aliases} new aliases."
            )
        )
