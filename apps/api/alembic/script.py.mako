"""${message}"""

# This is the Mako template Alembic uses to render new revision files.
# Template variables provided by Alembic / Mako:
# - up_revision: the new revision id
# - down_revision: the parent revision id(s)
# - branch_labels: branch labels for branching migration graphs
# - depends_on: optional other revision dependencies
# - imports: any extra import lines autogenerate may include
# - upgrades / downgrades: the generated upgrade/downgrade Python code blocks

revision = ${repr(up_revision)}
down_revision = ${repr(down_revision)}
branch_labels = ${repr(branch_labels)}
depends_on = ${repr(depends_on)}

from alembic import op
import sqlalchemy as sa
${imports if imports else ""}


def upgrade() -> None:
    # The upgrade() function should contain operations that move the DB
    # schema forward to the new revision. Alembic's autogenerate will
    # populate the '${upgrades}' placeholder when creating a revision.
    ${upgrades if upgrades else "pass"}


def downgrade() -> None:
    # The downgrade() function should reverse the changes made in upgrade()
    # so the database can be returned to the previous revision. This block
    # is populated by autogenerate into the '${downgrades}' placeholder.
    ${downgrades if downgrades else "pass"}

