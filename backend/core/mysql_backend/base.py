"""Backend MySQL do Django com uma diferença: a chave estrangeira de uma coluna nova vai num comando à parte.

O Django junta "ADD COLUMN x" e "ADD CONSTRAINT ... FOREIGN KEY (x)" num único ALTER TABLE. O TiDB (MySQL
compatível, usado em produção) recusa isso com "Key column 'x' doesn't exist in table". Em comandos separados,
funciona no TiDB e no MySQL; o resto é o backend padrão.

Pelo mesmo motivo, coluna nova com unique=True vira dois comandos (o TiDB recusa "ADD COLUMN ... UNIQUE"
com o erro 8200): primeiro a coluna, depois a restrição de unicidade.
"""
import copy

from django.db.backends.mysql import base, schema


class DatabaseSchemaEditor(schema.DatabaseSchemaEditor):
    sql_create_column_inline_fk = None

    def add_field(self, model, field):
        if not field.unique or field.primary_key:
            return super().add_field(model, field)
        plain = copy.copy(field)
        plain._unique = False
        plain.__dict__.pop("unique", None)  # `unique` é cached_property no Field
        super().add_field(model, plain)
        self.execute(self._create_unique_sql(model, [field]))


class DatabaseWrapper(base.DatabaseWrapper):
    SchemaEditorClass = DatabaseSchemaEditor
