"""Directory visibility must not grant access to other customer workflows."""
import unittest
import psycopg
from psycopg.types.json import Jsonb
from fixtures import session, rpc
from local_db import connect
from test_catalogue import seed_catalogue


class CoordinatorCustomers(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with connect() as c:
            seed_catalogue(c)

    def setUp(self):
        self.c = connect()
        self.addCleanup(self.c.close)
        self.c.execute('BEGIN')
        self.c.execute("""
          INSERT INTO sa_snapshot_20261019.sa_rmp_price_types(id,name,price_for,created_at,updated_at)
            VALUES(41,'End Customer',0,now(),now()),(42,' regular ',0,now(),now());
          UPDATE sa_snapshot_20261019.sa_users SET rmp_price_type_id=CASE id WHEN 103 THEN 1 ELSE 41 END
            WHERE id IN (103,203);
          INSERT INTO sa_snapshot_20261019.sa_users
            (id,email,name,role,created_by_id,rmp_price_type_id,approved,created_at,updated_at,deleted_at)
          VALUES
            (303,'free@example.invalid','Free',3,NULL,42,NULL,now(),now(),NULL),
            (403,'own@example.invalid','Owned',3,101,41,true,now(),now(),NULL),
            (503,'gone@example.invalid','Gone',3,NULL,41,true,now(),now(),now()),
            (603,'other@example.invalid','Other type',3,NULL,NULL,true,now(),now(),NULL)
        """)
        session(self.c,101)

    def page(self, filters, cursor=None, limit=30):
        return rpc(self.c,'v1_coordinator_customers',(Jsonb(filters),cursor,limit))

    def test_scope_and_type_intersections(self):
        for scope, groups in [('mine',[[403,103],[103],[403]]),
                              ('all',[[603,403,303,203,103],[303,103],[403,203]])]:
            for kind, expected in zip(['all','regular','end'],groups):
                rows = self.page(dict(assignment=scope,customer_type=kind))['data']
                self.assertEqual([int(p['id']) for p in rows],expected)
        self.assertEqual([p['assignment'] for p in self.page({})['data']],['mine','mine'])
        free = self.page(dict(assignment='all',search='FREE',approved=[None]))['data']
        self.assertEqual([p['assignment'] for p in free],['unassigned'])

    def test_pagination_and_scope_binding(self):
        filters = dict(assignment='all',customer_type='end')
        first = self.page(filters,limit=1)
        self.assertEqual(first['data'][0]['id'],'403')
        second = self.page(filters,first['next_cursor'],1)
        self.assertEqual(second['data'][0]['id'],'203')
        self.assertIsNone(second['next_cursor'])
        with self.assertRaises(psycopg.errors.InvalidParameterValue):
            self.page(dict(assignment='mine'),first['next_cursor'])

    def test_other_customer_is_directory_only(self):
        row, = self.page(dict(assignment='all',search='persona-203'))['data']
        self.assertEqual(row['assignment'],'other')
        self.assertNotIn('addresses',row)
        self.assertNotIn('features',row)
        self.assertNotIn('can_manage',row)
        self.assertNotIn('203',[p['id'] for p in rpc(self.c,'v1_people_list',(3,))['data']])
        with self.assertRaises(psycopg.errors.NoDataFound):
            rpc(self.c,'v1_person_get',(203,))

    def test_reject_non_coordinators_and_unknown_filters(self):
        for filters in [dict(assignment='any'),dict(customer_type='other'),dict(role=10),dict(coordinator_id='201')]:
            with self.assertRaises(psycopg.errors.InvalidParameterValue), self.c.transaction():
                self.page(filters)
        for actor in [100,102,103,110]:
            self.c.execute('RESET ROLE')
            session(self.c,actor)
            with self.assertRaises(psycopg.errors.InsufficientPrivilege), self.c.transaction():
                self.page(dict(assignment='all'))
