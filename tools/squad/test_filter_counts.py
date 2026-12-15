"""Run on the isolated Squad fixture DB only, after the directory/count migrations."""
import unittest
import psycopg
from psycopg.types.json import Jsonb
from fixtures import session, rpc
from local_db import connect
from test_catalogue import seed_catalogue


class FilterCounts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with connect() as c:
            seed_catalogue(c)

    def setUp(self):
        self.c = connect()
        self.addCleanup(self.c.close)
        self.c.execute("BEGIN")
        self.c.execute("""
            INSERT INTO sa_snapshot_20261019.sa_rmp_price_types(id,name,price_for,created_at,updated_at)
              VALUES(41,'End Customer',0,now(),now()),(42,' Regular ',0,now(),now());
            INSERT INTO sa_snapshot_20261019.sa_users
              (id,email,name,role,created_by_id,rmp_price_type_id,approved,onboarded,disabled,created_at,updated_at)
              SELECT i,'fixture'||i||'@example.invalid','Filter test '||i,3,
                     CASE WHEN i%2=0 THEN 101 ELSE 201 END,
                     CASE i%3 WHEN 0 THEN 41 WHEN 1 THEN 42 END,true,true,false,now(),now()
              FROM generate_series(1300,1411) i
        """)

    def test_cross_filters_cover_all_pages(self):
        session(self.c, 101)
        queries = [dict(key=assignment+'.'+kind,source='coordinator_customers',
                        args=dict(filters=dict(assignment=assignment,customer_type=kind,search='Filter test')))
                   for assignment in ('mine','all') for kind in ('all','regular','end')]
        totals = rpc(self.c,'v1_filter_counts',(Jsonb(queries),))['counts']
        self.assertEqual(totals['mine.all'],'56')
        self.assertEqual(totals['all.all'],'112')
        for query in queries:
            ids, cursor = set(), None
            while True:
                page = rpc(self.c, 'v1_coordinator_customers', (Jsonb(query['args']['filters']),cursor,7))
                ids.update(row['id'] for row in page['data'])
                cursor = page['next_cursor']
                if not cursor:
                    break
            self.assertEqual(totals[query['key']],str(len(ids)))

    def test_dealer_cannot_query_global_directory(self):
        session(self.c, 110)
        with self.assertRaises(psycopg.errors.InsufficientPrivilege):
            rpc(self.c,'v1_filter_counts',(Jsonb([dict(key='all',source='coordinator_customers',
                    args=dict(filters=dict(assignment='all')))]),))

    def test_missing_matches_and_duplicate_keys(self):
        session(self.c, 101)
        q = dict(key='customers',source='people_list',args=dict(role=3,search='no_such_customer_019'))
        self.assertEqual(rpc(self.c,'v1_filter_counts',(Jsonb([q]),))['counts'],{'customers':'0'})
        with self.assertRaises(psycopg.errors.InvalidParameterValue):
            rpc(self.c,'v1_filter_counts',(Jsonb([q,q]),))
