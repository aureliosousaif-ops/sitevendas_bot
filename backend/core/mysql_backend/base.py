"""Backend MySQL do Django com uma diferença: a chave estrangeira de uma coluna nova vai num comando à parte.

O Django junta "ADD COLUMN x" e "ADD CONSTRAINT ... FOREIGN KEY (x)" num único ALTER TABLE. O TiDB (MySQL
compatível, usado em produção) recusa isso com "Key column 'x' doesn't exist in table". Em comandos separados,
funciona no TiDB e no MySQL; o resto é o backend padrão.
"""
from django.db.backends.mysql import base, schema


class DatabaseSchemaEditor(schema.DatabaseSchemaEditor):
    sql_create_column_inline_fk = None


class DatabaseWrapper(base.DatabaseWrapper):
    SchemaEditorClass = DatabaseSchemaEditor
